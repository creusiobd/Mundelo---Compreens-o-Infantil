import {test, expect, type Page, type Route} from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
const origin = 'https://mundelo-fixture.onrender.com';
const api = 'https://qopxjinlcravchuignuk.supabase.co';
const fixturePassword = 'private-synthetic-fixture-value';

async function virtual(page: Page, options: {host?: string; auth?: (route: Route) => Promise<void>} = {}) {
  const unexpected: string[] = [], calls: string[] = [];
  const host = options.host ?? origin;
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === api && options.auth) {calls.push(url.pathname); await options.auth(route); return;}
    if (url.origin !== host) {unexpected.push(url.origin); await route.abort(); return;}
    const file = path.resolve('dist-onb-staging', '.' + (url.pathname === '/' ? '/adult/index.html' : url.pathname));
    if (!file.startsWith(path.resolve('dist-onb-staging') + path.sep)) {await route.abort(); return;}
    try {await route.fulfill({status: 200, path: file, contentType: file.endsWith('.html') ? 'text/html' : file.endsWith('.css') ? 'text/css' : 'text/javascript'});}
    catch {await route.abort();}
  });
  return {unexpected, calls};
}
const reply = (route: Route, status: number, code?: string) => route.fulfill({status, contentType: 'application/json', headers: {'X-Supabase-Api-Version': '2024-01-01', 'Access-Control-Expose-Headers': 'X-Supabase-Api-Version'}, body: JSON.stringify(code ? {code, msg: 'Provider detail withheld by UI'} : {})});
async function openSignup(page: Page) {
  await page.getByRole('button', {name: 'Criar conta', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'Crie sua conta', exact: true})).toBeFocused();
}
async function fillSignup(page: Page) {
  await page.getByLabel('Senha', {exact: true}).fill(fixturePassword);
  await page.getByLabel('Confirmar senha', {exact: true}).fill(fixturePassword);
}

test('create account opens a form; blank, short and mismatched passwords never contact Auth', async ({page}) => {
  const observed = await virtual(page);
  await page.goto(origin + '/adult/index.html');
  await expect(page.getByRole('heading', {name: 'Entre no MUNDELO'})).toBeFocused();
  await expect(page.getByLabel('Senha', {exact: true})).toHaveValue('');
  await openSignup(page);
  expect(observed.calls).toEqual([]);
  await page.getByRole('button', {name: 'Criar conta', exact: true}).click();
  await expect(page.getByRole('alert')).toHaveText('Informe sua senha para continuar.');
  await expect(page.getByLabel('Senha', {exact: true})).toBeFocused();
  await page.getByLabel('Senha', {exact: true}).fill('short');
  await page.getByRole('button', {name: 'Criar conta', exact: true}).click();
  await expect(page.getByRole('alert')).toContainText('pelo menos 16 caracteres');
  await page.getByLabel('Senha', {exact: true}).fill(fixturePassword);
  await page.getByLabel('Confirmar senha', {exact: true}).fill('different-synthetic-fixture');
  await page.getByRole('button', {name: 'Criar conta', exact: true}).click();
  await expect(page.getByRole('alert')).toHaveText('As senhas precisam ser iguais.');
  await expect(page.getByRole('button', {name: 'Encerrar sessão'})).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('Sua sessão expirou');
  expect(observed.unexpected).toEqual([]);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
});

test('signup denied by provider stays recoverable and never reports an expired session', async ({page}) => {
  const observed = await virtual(page, {auth: route => reply(route, 400, 'hook_returned_error')});
  await page.goto(origin + '/adult/index.html'); await openSignup(page); await fillSignup(page);
  await page.getByRole('button', {name: 'Criar conta', exact: true}).click();
  await expect(page.getByRole('alert')).toContainText('Não foi possível criar sua conta agora');
  await expect(page.getByRole('alert')).toBeFocused();
  await expect(page.getByLabel('Senha', {exact: true})).toHaveValue('');
  await expect(page.getByLabel('Confirmar senha', {exact: true})).toHaveValue('');
  await expect(page.getByRole('button', {name: 'Encerrar sessão'})).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('sessão expirou');
  await expect(page.locator('body')).not.toContainText('Provider detail withheld');
  await page.getByRole('button', {name: 'Voltar para entrar'}).click();
  await expect(page.getByRole('heading', {name: 'Entre no MUNDELO'})).toBeFocused();
  expect(observed.calls).toEqual(['/auth/v1/signup']);
  expect(observed.unexpected).toEqual([]);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
});

test('signup forbidden by the synthetic gate explains required release without suggesting a transient outage', async ({page}) => {
  const observed = await virtual(page, {auth: route => reply(route, 403, 'hook_returned_error')});
  await page.goto(origin + '/adult/index.html'); await openSignup(page); await fillSignup(page);
  await page.getByRole('button', {name: 'Criar conta', exact: true}).click();
  await expect(page.getByRole('alert')).toContainText('Cadastro de teste não liberado');
  await expect(page.getByRole('alert')).toContainText('A equipe responsável precisa liberar o teste');
  await expect(page.getByRole('alert')).toBeFocused();
  await expect(page.getByRole('alert')).not.toContainText('instantes');
  await expect(page.locator('body')).not.toContainText('sessão expirou');
  await expect(page.locator('body')).not.toContainText('Provider detail withheld');
  await expect(page.getByRole('button', {name: 'Encerrar sessão'})).toHaveCount(0);
  await expect(page.getByLabel('Senha', {exact: true})).toHaveValue('');
  await expect(page.getByLabel('Confirmar senha', {exact: true})).toHaveValue('');
  await page.getByRole('button', {name: 'Voltar para entrar'}).click();
  await expect(page.getByRole('heading', {name: 'Entre no MUNDELO'})).toBeFocused();
  expect(observed.calls).toEqual(['/auth/v1/signup']);
  expect(observed.unexpected).toEqual([]);
});

test('invalid login credentials can be corrected and retried without logout', async ({page}) => {
  let attempts = 0;
  const observed = await virtual(page, {auth: route => reply(route, 400, ++attempts === 1 ? 'invalid_credentials' : 'email_not_confirmed')});
  await page.goto(origin + '/adult/index.html');
  await page.getByLabel('Senha', {exact: true}).fill(fixturePassword);
  await page.getByRole('button', {name: 'Entrar', exact: true}).click();
  await expect(page.getByRole('alert')).toContainText('Confira a conta e a senha');
  await expect(page.getByLabel('Senha', {exact: true})).toHaveValue('');
  await page.getByLabel('Senha', {exact: true}).fill(fixturePassword);
  await page.getByRole('button', {name: 'Entrar', exact: true}).click();
  await expect(page.getByRole('alert')).toContainText('Falta confirmar seu e-mail');
  expect(observed.calls).toEqual(['/auth/v1/token', '/auth/v1/token']);
  await expect(page.getByRole('button', {name: 'Encerrar sessão'})).toHaveCount(0);
  expect(observed.unexpected).toEqual([]);
});

test('recovery does not ask for a password and uses a neutral confirmation', async ({page}) => {
  const observed = await virtual(page, {auth: route => reply(route, 200)});
  await page.goto(origin + '/adult/index.html');
  await page.getByRole('button', {name: 'Esqueci minha senha'}).click();
  await expect(page.getByRole('heading', {name: 'Recupere sua senha'})).toBeFocused();
  await expect(page.getByLabel('Senha', {exact: true})).toHaveCount(0);
  expect(observed.calls).toEqual([]);
  await page.getByRole('button', {name: 'Enviar link de recuperação'}).click();
  await expect(page.getByRole('status')).toHaveText('Recuperação pendente');
  await expect(page.locator('body')).toContainText('Se a conta estiver disponível');
  await page.getByRole('button', {name: 'Voltar para entrar'}).click();
  await expect(page.getByRole('heading', {name: 'Entre no MUNDELO'})).toBeFocused();
  expect(observed.calls).toEqual(['/auth/v1/recover']);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  expect(observed.unexpected).toEqual([]);
});

for (const intent of ['signup', 'login', 'recovery'] as const) {
  test('service unavailable during ' + intent + ' offers a usable way back', async ({page}) => {
    const observed = await virtual(page, {auth: route => reply(route, 503, 'unexpected_failure')});
    await page.goto(origin + '/adult/index.html');
    if (intent === 'signup') {await openSignup(page); await fillSignup(page);}
    else if (intent === 'login') await page.getByLabel('Senha', {exact: true}).fill(fixturePassword);
    else await page.getByRole('button', {name: 'Esqueci minha senha'}).click();
    await page.getByRole('button', {name: intent === 'signup' ? 'Criar conta' : intent === 'login' ? 'Entrar' : 'Enviar link de recuperação', exact: true}).click();
    await expect(page.getByRole('alert')).toContainText('Não conseguimos conectar agora');
    await expect(page.getByRole('button', {name: 'Encerrar sessão'})).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('sessão expirou');
    expect(observed.calls.length).toBeGreaterThan(0);
    expect(observed.unexpected).toEqual([]);
    expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  });
}

test('rate limited recovery keeps the form available and allows a later retry', async ({page}) => {
  let attempts = 0;
  const observed = await virtual(page, {auth: route => ++attempts === 1 ? reply(route, 429, 'over_email_send_rate_limit') : reply(route, 200)});
  await page.goto(origin + '/adult/index.html');
  await page.getByRole('button', {name: 'Esqueci minha senha'}).click();
  await page.getByRole('button', {name: 'Enviar link de recuperação'}).click();
  await expect(page.getByRole('alert')).toContainText('Vamos aguardar um pouco');
  await page.getByRole('button', {name: 'Enviar link de recuperação'}).click();
  await expect(page.getByRole('status')).toHaveText('Recuperação pendente');
  expect(observed.calls).toEqual(['/auth/v1/recover', '/auth/v1/recover']);
});

test('double submission is blocked while signup is pending', async ({page}) => {
  let release!: () => void;
  const barrier = new Promise<void>(resolve => {release = resolve;});
  const observed = await virtual(page, {auth: async route => {await barrier; await reply(route, 400, 'hook_returned_error');}});
  await page.goto(origin + '/adult/index.html'); await openSignup(page); await fillSignup(page);
  await page.getByRole('button', {name: 'Criar conta', exact: true}).click();
  await expect(page.getByRole('button', {name: 'Aguarde…'})).toBeDisabled();
  await expect(page.getByRole('button', {name: 'Voltar para entrar'})).toBeDisabled();
  release();
  await expect(page.getByRole('alert')).toContainText('Não foi possível criar sua conta agora');
  expect(observed.calls).toEqual(['/auth/v1/signup']);
});

test('another origin cannot reuse compiled staging configuration', async ({page}) => {
  const observed = await virtual(page, {host: 'https://other-fixture.onrender.com'});
  await page.goto('https://other-fixture.onrender.com/adult/index.html');
  await expect(page.getByRole('heading', {name: 'Homologação indisponível'})).toBeVisible();
  expect(observed.unexpected).toEqual([]);
});

test('callback without context removes code and offers a fresh login, not a false session expiry', async ({page}) => {
  const observed = await virtual(page);
  await page.goto(origin + '/adult/callback.html?code=synthetic-no-context');
  await expect(page.getByRole('alert')).toContainText('Não conseguimos validar este link');
  expect(new URL(page.url()).search).toBe('');
  await expect(page.getByRole('button', {name: 'Encerrar sessão'})).toHaveCount(0);
  await openSignup(page);
  expect(observed.unexpected).toEqual([]);
});

for (const width of [320, 768, 1440]) {
  test('login, signup and recovery have keyboard focus, reflow and axe coverage at ' + width, async ({page}) => {
    const observed = await virtual(page);
    await page.setViewportSize({width, height: 900});
    await page.goto(origin + '/adult/index.html');
    await expect(page.getByRole('heading', {name: 'Entre no MUNDELO'})).toBeFocused();
    await expect(page.getByLabel('Conta de teste')).toBeEnabled();
    await page.keyboard.press('Tab'); await expect(page.getByLabel('Conta de teste')).toBeFocused();
    for (const mode of ['login', 'signup', 'recovery']) {
      if (mode === 'signup') await openSignup(page);
      if (mode === 'recovery') {await page.getByRole('button', {name: 'Voltar para entrar'}).click(); await page.getByRole('button', {name: 'Esqueci minha senha'}).click();}
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect((await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([]);
    }
    expect(observed.unexpected).toEqual([]);
  });
}
