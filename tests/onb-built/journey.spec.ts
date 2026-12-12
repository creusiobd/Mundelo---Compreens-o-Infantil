import {test,expect,type APIRequestContext,type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const entry='/adult/index.html';
async function callback(request:APIRequestContext,email:string,type:string){
 for(let attempt=0;attempt<40;attempt++){
  const list=await(await request.get('http://127.0.0.1:54324/api/v1/messages')).json();
  for(const hit of list.messages||[]){
   if(!hit.To?.some((t:{Address:string})=>t.Address===email))continue;
   const mail=await(await request.get('http://127.0.0.1:54324/api/v1/message/'+encodeURIComponent(hit.ID))).json();
   for(const raw of ((mail.Text||'')+' '+(mail.HTML||'')).match(/https?:\/\/[^\s<>"']+/g)||[]){
    const u=new URL(raw.replaceAll('&amp;','&').replace(/\)\.?$/,''));
    if(u.origin!=='http://127.0.0.1:54321'||u.pathname!=='/auth/v1/verify'||u.searchParams.get('type')!==type||!u.searchParams.has('token'))continue;
    const response=await request.get(u.href,{maxRedirects:0});const loc=response.headers().location;
    if(loc){const result=new URL(loc,u.origin);expect(result.origin+result.pathname).toBe('http://127.0.0.1:3000/adult/callback.html');return result.href;}
   }
  }
  await new Promise(r=>setTimeout(r,500));
 }
 throw Error('Retorno sintético indisponível');
}
async function follow(page:Page,url:string){
 try{await page.goto(url,{waitUntil:'domcontentloaded'});}catch{throw Error('Falha na navegação do retorno (URL sensível omitida)');}
}
async function accept(page:Page,journey='FAMILY'){
 await expect(page.getByRole('button',{name:'Continuar',exact:true})).toBeDisabled();
 await page.getByLabel('Aceito os termos de ensaio').check();
 await page.getByLabel('Aceito a privacidade de ensaio').check();
 await page.getByLabel('Jornada',{exact:true}).selectOption(journey);
 await page.getByRole('button',{name:'Continuar',exact:true}).click();
}
test('build servido: familiar, confirmação automática, aceites, espaço vazio e saída',async({page,request})=>{
 const requests:string[]=[];page.on('request',r=>requests.push(r.url().split('?')[0]));
 await page.goto(entry);
 await expect(page.getByRole('heading',{name:'Entre no MUNDELO'})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Entre no MUNDELO',exact:true})).toBeFocused();
 await page.getByRole('button',{name:'Criar conta',exact:true}).click();
 await page.getByRole('button',{name:'Criar conta',exact:true}).click();
 await expect(page.getByRole('status')).toHaveText('Confirmação pendente');
 await follow(page,await callback(request,'adulto-a@example.invalid','signup'));
 await expect(page.getByRole('status')).toHaveText('Entre no MUNDELO');
 expect(new URL(page.url()).search).toBe('');
 expect(await page.evaluate(()=>[localStorage.length,sessionStorage.length])).toEqual([0,0]);
 await page.getByRole('button',{name:'Entrar',exact:true}).click();
 await expect(page.getByRole('status')).toHaveText('Aceites necessários');
 await accept(page);
 await expect(page.getByRole('heading',{name:'Seu espaço de cuidado'})).toBeVisible();
 await page.getByRole('button',{name:'Revalidar espaço'}).click();
 await expect(page.getByRole('status')).toHaveText('Acolhimento adulto');
 expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
 await page.getByRole('button',{name:'Encerrar sessão'}).click();
 await expect(page.getByRole('status')).toHaveText('Entre no MUNDELO');
 expect(requests.some(u=>u.includes('/@vite/')||u.includes('/src/')||u.includes('/tests/'))).toBe(false);
 expect(requests.every(u=>['http://127.0.0.1:3000','http://127.0.0.1:54321'].includes(new URL(u).origin))).toBe(true);
});
test('build servido: retomada da confirmação e abandono de aceites/recuperação',async({page,request})=>{
 await page.goto(entry);await page.getByLabel('Conta de teste',{exact:true}).selectOption('adulto-b@example.invalid');
 await page.getByRole('button',{name:'Criar conta',exact:true}).click();
 await page.getByRole('button',{name:'Criar conta',exact:true}).click();
 await expect(page.getByRole('status')).toHaveText('Confirmação pendente');
 await page.reload();await expect(page.getByRole('status')).toHaveText('Confirmação pendente');
 const url=await callback(request,'adulto-b@example.invalid','signup');
 await follow(page,url);await expect(page.getByRole('status')).toHaveText('Entre no MUNDELO');
 await page.getByRole('button',{name:'Entrar',exact:true}).click();
 await expect(page.getByRole('status')).toHaveText('Aceites necessários');
 await page.getByRole('button',{name:'Encerrar sessão'}).click();
 await expect(page.getByRole('status')).toHaveText('Entre no MUNDELO');
 await expect(page.getByRole('heading',{name:'Seu espaço de cuidado'})).toHaveCount(0);
 await page.getByRole('button',{name:'Esqueci minha senha'}).click();
 await page.getByRole('button',{name:'Enviar link de recuperação'}).click();
 await expect(page.getByRole('status')).toHaveText('Recuperação pendente');
 await page.getByRole('button',{name:'Voltar para entrar'}).click();
 await expect(page.getByRole('status')).toHaveText('Entre no MUNDELO');
 expect(await page.evaluate(()=>[localStorage.length,sessionStorage.length])).toEqual([0,0]);
});
test('build servido: profissional, recuperação retomada, novo login e expiração',async({page,request})=>{
 await page.goto(entry);await page.getByLabel('Conta de teste',{exact:true}).selectOption('adulto-p@example.invalid');
 await page.getByRole('button',{name:'Criar conta',exact:true}).click();
 await page.getByRole('button',{name:'Criar conta',exact:true}).click();
 await expect(page.getByRole('status')).toHaveText('Confirmação pendente');
 await follow(page,await callback(request,'adulto-p@example.invalid','signup'));
 await expect(page.getByRole('status')).toHaveText('Entre no MUNDELO');
 await page.getByRole('button',{name:'Esqueci minha senha'}).click();
 await page.getByRole('button',{name:'Enviar link de recuperação'}).click();
 await expect(page.getByRole('status')).toHaveText('Recuperação pendente');
 await page.reload();await expect(page.getByRole('status')).toHaveText('Recuperação pendente');
 await follow(page,await callback(request,'adulto-p@example.invalid','recovery'));
 await expect(page.getByRole('status')).toHaveText('Redefinir senha');
 expect(new URL(page.url()).search).toBe('');
 expect(await page.evaluate(()=>[localStorage.length,sessionStorage.length])).toEqual([0,0]);
 await expect(page.getByRole('button',{name:'Continuar',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Salvar nova senha'}).click();
 await expect(page.getByRole('status')).toHaveText('Entre no MUNDELO');
 await page.getByRole('button',{name:'Entrar',exact:true}).click();
 await expect(page.getByRole('status')).toHaveText('Aceites necessários');
 await accept(page,'PRO_INFO');
 await expect(page.getByRole('heading',{name:'Informações profissionais'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Revalidar espaço'})).toHaveCount(0);
 await page.clock.install();await page.clock.fastForward(24*60*60*1000);
 await expect(page.getByRole('alert')).toBeVisible();
 await expect(page.getByRole('heading',{name:'Informações profissionais'})).toHaveCount(0);
});
test('retorno sem contexto PKCE não autentica nem envia código ao provedor',async({page})=>{
 const calls:string[]=[];page.on('request',r=>{if(r.url().includes(':54321'))calls.push(r.method());});
 await follow(page,'http://127.0.0.1:3000/adult/callback.html?code=synthetic-no-context');
 await expect(page.getByRole('alert')).toBeVisible();
 expect(new URL(page.url()).search).toBe('');
 await expect(page.getByRole('button',{name:'Continuar',exact:true})).toHaveCount(0);
 expect(calls).toEqual([]);
});
test('outra origem local não habilita o build',async({page})=>{
 const calls:string[]=[];page.on('request',r=>{if(r.url().includes(':54321'))calls.push(r.method());});
 await page.goto('http://localhost:3000/adult/index.html');
 await expect(page.getByRole('heading',{name:'Homologação indisponível'})).toBeVisible();
 expect(calls).toEqual([]);
});
for(const width of [320,768,1440]){
 test('build servido: teclado, foco, reflow e axe '+width+'px',async({page})=>{
  await page.setViewportSize({width,height:800});await page.goto(entry);
  const heading=page.getByRole('heading',{name:'Entre no MUNDELO',exact:true});await expect(heading).toBeFocused();
  await page.keyboard.press('Tab');await expect(page.getByLabel('Conta de teste',{exact:true})).toBeFocused();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze()).violations).toEqual([]);
 });
}
