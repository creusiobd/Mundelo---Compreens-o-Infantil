import React, {useEffect, useRef, useState} from 'react';
import {SupabaseAdultIdentityAdapter} from '../infrastructure/supabaseAdultIdentityAdapter';
import {stagingPassword, type StagingSettings} from '../domain/adultStagingConfig';
import {AdultSessionController, localCredentialsAllowed, type AdultState, type Journey} from '../domain/adultIdentityPort';
import {IdentityFailure, identityFailureCode, type IdentityFailureCode} from '../domain/adultIdentityFailure';
const SyntheticCareWorkspace=React.lazy(()=>import('./SyntheticCareWorkspace').then(m=>({default:m.SyntheticCareWorkspace})));

type Stage = 'entry' | 'confirm' | 'recover' | 'reset' | 'accept' | 'welcome' | 'error';
type Intent = 'login' | 'signup' | 'recovery';
type Operation = Intent | 'callback' | 'reset' | 'access' | 'logout';
type Notice = {title: string; detail: string};
const titles: Record<Intent, string> = {login: 'Entre no MUNDELO', signup: 'Crie sua conta', recovery: 'Recupere sua senha'};

function failureNotice(code: IdentityFailureCode, operation: Operation): Notice {
  if (code === 'ACCESS_DENIED') return operation === 'signup'
    ? {title: 'Cadastro de teste não liberado', detail: 'O cadastro está bloqueado para esta conta neste ambiente. A equipe responsável precisa liberar o teste antes de você continuar.'}
    : {title: 'Operação não autorizada', detail: 'Esta operação não foi autorizada para a conta de teste. Procure a equipe responsável pelo ambiente para continuar.'};
  if (code === 'INVALID_CREDENTIALS') return {title: 'Não foi possível entrar', detail: 'Confira a conta e a senha e tente novamente.'};
  if (code === 'EMAIL_UNCONFIRMED') return {title: 'Falta confirmar seu e-mail', detail: 'Abra o link de confirmação antes de entrar. Se precisar de um novo link, inicie o cadastro novamente.'};
  if (code === 'RATE_LIMITED') return {title: 'Vamos aguardar um pouco', detail: 'Houve muitas tentativas em pouco tempo. Aguarde alguns minutos antes de tentar novamente.'};
  if (code === 'SERVICE_UNAVAILABLE') return {title: 'Não conseguimos conectar agora', detail: 'O serviço está temporariamente indisponível. Verifique sua conexão e tente novamente em instantes.'};
  if (code === 'LINK_EXPIRED') return {title: 'Este link expirou', detail: 'Solicite um novo link e abra-o na mesma aba em que iniciou o pedido.'};
  if (code === 'INVALID_LINK') return {title: 'Não conseguimos validar este link', detail: 'Ele pode já ter sido usado ou aberto em outra aba. Inicie um novo pedido e abra o novo link nesta mesma aba.'};
  if (code === 'SESSION_EXPIRED') return {title: 'Sua sessão expirou', detail: 'Por segurança, o conteúdo foi fechado. Encerre a sessão para entrar novamente.'};
  if (code === 'INVALID_INPUT') return {title: 'Confira os dados informados', detail: 'Revise os campos antes de continuar.'};
  const title = operation === 'signup' ? 'Não foi possível criar sua conta agora'
    : operation === 'recovery' ? 'Não foi possível enviar o link agora'
    : operation === 'logout' ? 'Não conseguimos confirmar a saída'
    : operation === 'login' ? 'Não foi possível entrar agora'
    : 'Não foi possível concluir esta etapa';
  return {title, detail: operation === 'logout'
    ? 'Seu acesso permanece bloqueado. Tente encerrar a sessão novamente quando a conexão estiver disponível.'
    : 'Não conseguimos concluir o pedido. Procure a equipe responsável pelo ambiente se o problema continuar.'};
}

export function AdultIdentityJourney({localBuild = false, staging}: {localBuild?: boolean; staging?: StagingSettings}) {
  const [stage, setStage] = useState<Stage>('entry');
  const [intent, setIntent] = useState<Intent>('login');
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('adulto-a@example.invalid');
  const [password, setPassword] = useState(staging ? '' : 'exemplo-sintetico-123');
  const [confirmation, setConfirmation] = useState(staging ? '' : 'exemplo-sintetico-123');
  const [showPassword, setShowPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [callback, setCallback] = useState('');
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [journey, setJourney] = useState<Journey>('FAMILY');
  const [state, setState] = useState<AdultState>({kind: 'SIGNED_OUT'});
  const [notice, setNotice] = useState<Notice | null>(null);
  const [fieldError, setFieldError] = useState('');
  const [success, setSuccess] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const alert = useRef<HTMLDivElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);
  const port = useRef<SupabaseAdultIdentityAdapter | null>(null);
  const controller = useRef<AdultSessionController | null>(null);
  const lock = useRef(false);
  const protectedBoundary = useRef(false);
  const operation = useRef<Operation>('login');
  const latestState = useRef<AdultState>({kind: 'SIGNED_OUT'});

  function showFailure(error: unknown) {
    setNotice(failureNotice(identityFailureCode(error), operation.current));
    setPassword(''); setConfirmation(''); setNewPassword(''); setCallback('');
    setTerms(false); setPrivacy(false); setShowPassword(false); setSuccess('');
    if (protectedBoundary.current || (port.current !== null && port.current.authenticatedContext() !== 'NONE')) {
      setStage('error');
    } else {
      port.current?.cancelPending();
      controller.current = null;
      setState({kind: 'SIGNED_OUT'}); setStage('entry');
    }
  }

  function get() {
    if (!port.current) {
      port.current = new SupabaseAdultIdentityAdapter({
        dev: import.meta.env.DEV, pageOrigin: location.origin,
        apiOrigin: staging?.apiOrigin ?? 'http://127.0.0.1:54321',
        publicKey: staging?.publicKey ?? import.meta.env.VITE_ONB_LAB_PUBLIC_KEY,
        continuity: true, localBuild, staging,
      });
    }
    if (!controller.current) {
      controller.current = new AdultSessionController(port.current, next => {
        latestState.current = next;
        setState(next);
        if (next.kind === 'ACCEPTANCE') {protectedBoundary.current = true; setStage('accept');}
        else if (next.kind === 'FAMILY' || next.kind === 'PRO_INFO') setStage('welcome');
        else if (next.kind === 'UNCERTAIN' || next.kind === 'BLOCKED') {
          if (operation.current === 'logout' && lock.current) setStage('error');
          else showFailure(new IdentityFailure(next.failure ?? 'OPERATION_FAILED'));
        }
        else if (next.kind === 'SIGNED_OUT') {
          protectedBoundary.current = false; setStage('entry'); setIntent('login');
          setTerms(false); setPrivacy(false); setNotice(null);
        }
      }, staging ? (account, secret) => /^adulto-[abp]@example\.invalid$/.test(account) && stagingPassword(secret) : localCredentialsAllowed);
    }
    return port.current;
  }

  async function run(action: Operation, task: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; operation.current = action; setBusy(true); setNotice(null); setSuccess('');
    try {get(); await task();}
    catch (error) {showFailure(error);}
    finally {lock.current = false; setBusy(false);}
  }

  useEffect(() => {
    const url = (localBuild || !!staging) && location.pathname === '/adult/callback.html' ? location.href : null;
    if (url !== null) history.replaceState(null, '', '/adult/index.html');
    void run('callback', async () => {
      const pending = get().pendingFlow();
      if (url !== null) {
        if (!pending) throw new IdentityFailure('INVALID_LINK');
        setEmail(pending.email); await get().completeCallback(url);
        setStage(pending.mode === 'RECOVERY_PENDING' ? 'reset' : 'entry'); setIntent('login');
        if (pending.mode === 'CONFIRM_PENDING') setSuccess('E-mail confirmado. Agora você pode entrar.');
      } else if (pending) {
        setEmail(pending.email); setStage(pending.mode === 'CONFIRM_PENDING' ? 'confirm' : 'recover');
      }
    });
  }, []);

  useEffect(() => {heading.current?.focus();}, [stage, intent]);
  useEffect(() => {if (notice) alert.current?.focus();}, [notice]);
  useEffect(() => {
    if (stage !== 'accept' && stage !== 'welcome') return;
    const check = () => {
      const deadline = port.current?.sessionDeadline();
      if (!deadline || Date.now() >= deadline) {
        operation.current = 'access'; setState({kind: 'UNCERTAIN', failure: 'SESSION_EXPIRED'});
        showFailure(new IdentityFailure('SESSION_EXPIRED'));
      }
    };
    check(); const timer = window.setInterval(check, 500); window.addEventListener('focus', check);
    return () => {clearInterval(timer); window.removeEventListener('focus', check);};
  }, [stage]);

  function navigate(next: Intent) {
    if (lock.current) return;
    setIntent(next); setNotice(null); setFieldError(''); setSuccess(''); setShowPassword(false);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    setFieldError(''); setNotice(null); setSuccess('');
    if (intent !== 'recovery' && (!password || (intent === 'signup' && password.length < 16))) {
      setFieldError(!password ? 'Informe sua senha para continuar.' : 'Use uma senha com pelo menos 16 caracteres.');
      passwordInput.current?.focus(); return;
    }
    if (intent === 'signup' && password !== confirmation) {setFieldError('As senhas precisam ser iguais.'); passwordInput.current?.focus(); return;}
    void run(intent, async () => {
      if (intent === 'signup') {await get().signup(email, password); setStage('confirm');}
      else if (intent === 'recovery') {await get().requestRecovery(email); setStage('recover');}
      else await controller.current!.login(email, password);
      if (staging) {setPassword(''); setConfirmation('');}
    });
  }

  async function leave() {
    await run('logout', async () => {
      if (protectedBoundary.current) {
        await controller.current!.logout();
        if (latestState.current.kind !== 'SIGNED_OUT') showFailure(new IdentityFailure('OPERATION_FAILED'));
        return;
      }
      if (get().authenticatedContext() !== 'NONE') await get().signOut();
      else get().cancelPending();
      controller.current = null;
      setCallback(''); setNewPassword(''); setNotice(null); setFieldError('');
      setState({kind: 'SIGNED_OUT'}); setStage('entry'); setIntent('login');
      setTerms(false); setPrivacy(false);
    });
  }

  const alias = email.includes('-a@') ? 'Adulto Teste A' : email.includes('-b@') ? 'Adulto Teste B' : 'Adulto Teste P';
  const title = stage === 'entry' ? titles[intent] : ({confirm: 'Confira seu e-mail', recover: 'Confira seu e-mail', reset: 'Crie uma nova senha', accept: 'Antes de continuar', welcome: 'Tudo pronto para começar', error: notice?.title ?? 'Vamos tentar novamente'})[stage];
  const status = busy ? 'Processando…' : stage === 'entry' ? titles[intent] : ({confirm: 'Confirmação pendente', recover: 'Recuperação pendente', reset: 'Redefinir senha', accept: 'Aceites necessários', welcome: 'Acolhimento adulto', error: notice?.title ?? 'Operação indisponível'})[stage];

  return <main className={stage==='welcome'&&staging?'adult-shell adult-shell-care':'adult-shell'}>
    <section className="adult-intro" aria-label="Sobre o MUNDELO">
      <a className="adult-brand" href="/adult/index.html" aria-label="MUNDELO, início"><svg aria-hidden="true" width="40" height="40" viewBox="0 0 28 28" fill="none"><rect width="28" height="28" rx="8" fill="#133E43"/><path d="M5.5 15.2C5.5 9.8 9.4 5.5 14 5.5C18.6 5.5 22.5 9.8 22.5 15.2M6.8 16.5C6.8 19.9 9.7 22.5 13.3 22.5C16.2 22.5 18.6 20.6 19.4 17.8" stroke="#80C5B5" strokeWidth="1.85" strokeLinecap="round"/><path d="M21.2 14.5C21.2 18.4 18.2 21.5 14.4 21.5C11.5 21.5 9.1 19.7 8.4 17.1" stroke="#F1CA91" strokeWidth="1.85" strokeLinecap="round"/><circle cx="14" cy="13.2" r="2.6" fill="#F1CA91"/></svg>MUNDELO</a>
      <p className="adult-tagline">Compreender é o<br />primeiro cuidado.</p>
      <p>Cada criança, um mundo.<br />Cada vínculo, uma descoberta.</p>
      <div className="adult-illustration" aria-hidden="true"><span /><span /><span /></div>
      <p className="adult-values">Escuta, respeito e espaço para descobrir.</p>
    </section>
    <section className="adult-card" aria-labelledby="adult-title">
      <p className="adult-environment">Ambiente de testes · Somente dados fictícios</p>
      <h1 id="adult-title" ref={heading} tabIndex={-1}>{title}</h1>
      {stage === 'entry' && <p className="adult-description">{intent === 'login' ? 'Um espaço de cuidado começa com uma boa-vinda.' : intent === 'signup' ? 'Vamos começar com calma, uma etapa de cada vez.' : 'Solicite um link para criar uma nova senha.'}</p>}
      <p role="status" className="adult-sr-only" aria-live="polite">{status}</p>
      {success && <p className="adult-success" aria-live="polite">{success}</p>}
      {notice && <div className="adult-notice" role="alert" ref={alert} tabIndex={-1}><strong>{notice.title}</strong><p>{notice.detail}</p></div>}

      {stage === 'entry' && <form onSubmit={submit} noValidate aria-busy={busy}>
        <fieldset disabled={busy}>
          <legend className="adult-sr-only">{titles[intent]}</legend>
          <label htmlFor="adult-identity">Conta de teste</label>
          <select id="adult-identity" value={email} onChange={event => setEmail(event.target.value)} aria-describedby="adult-fixture-help">
            {['a', 'b', 'p'].map(id => <option key={id}>adulto-{id}@example.invalid</option>)}
          </select>
          <p id="adult-fixture-help" className="adult-hint">Use uma das contas fictícias disponíveis. Crianças e vínculos neste ambiente são exclusivamente fictícios.</p>
          {intent !== 'recovery' && <>
            <label htmlFor="adult-password">Senha</label>
            <div className="adult-password"><input id="adult-password" ref={passwordInput} type={showPassword ? 'text' : 'password'} autoComplete="off" maxLength={128} value={password} onChange={event => {setPassword(event.target.value); setFieldError('');}} aria-invalid={!!fieldError} aria-describedby={fieldError ? 'adult-field-error' : intent === 'signup' ? 'adult-password-help' : undefined} />
              <button type="button" className="adult-reveal" aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Ocultar senha' : 'Mostrar senha'}</button>
            </div>
            {intent === 'signup' && <><p id="adult-password-help" className="adult-hint">Use pelo menos 16 caracteres e uma senha exclusiva para este teste.</p><label htmlFor="adult-confirm-password">Confirmar senha</label><input id="adult-confirm-password" type="password" autoComplete="off" maxLength={128} value={confirmation} onChange={event => {setConfirmation(event.target.value); setFieldError('');}} aria-invalid={!!fieldError} aria-describedby={fieldError ? 'adult-field-error' : undefined} /></>}
          </>}
          {fieldError && <p id="adult-field-error" role="alert" className="adult-field-error">{fieldError}</p>}
          <button className="adult-primary" type="submit">{busy ? 'Aguarde…' : intent === 'login' ? 'Entrar' : intent === 'signup' ? 'Criar conta' : 'Enviar link de recuperação'}</button>
        </fieldset>
      </form>}

      {stage === 'entry' && <nav className="adult-alternatives" aria-label="Opções de acesso">
        {intent === 'login' ? <><button disabled={busy} type="button" onClick={() => navigate('recovery')}>Esqueci minha senha</button><p>Ainda não tem uma conta?</p><button disabled={busy} type="button" className="adult-secondary" onClick={() => navigate('signup')}>Criar conta</button></>
          : <button disabled={busy} type="button" onClick={() => navigate('login')}>Voltar para entrar</button>}
      </nav>}

      {(stage === 'confirm' || stage === 'recover') && <div className="adult-pending">
        <p>{stage === 'confirm' ? 'Enviamos as orientações para confirmar sua conta.' : 'Se a conta estiver disponível neste teste, você receberá um link para redefinir a senha.'}</p>
        <p>{staging ? 'Consulte a caixa de e-mails de teste.' : 'Consulte o Mailpit local.'} Abra o link nesta mesma aba em até cinco minutos.</p>
        {!localBuild && !staging && <><label htmlFor="adult-callback">URL de retorno</label><input id="adult-callback" autoComplete="off" value={callback} onChange={event => setCallback(event.target.value)} /><button disabled={busy || !callback} className="adult-primary" onClick={() => void run('callback', async () => {const mode = stage; try {await get().completeCallback(callback); setStage(mode === 'recover' ? 'reset' : 'entry'); setIntent('login');} finally {setCallback('');}})}>Confirmar retorno</button></>}
      </div>}

      {stage === 'reset' && <form onSubmit={event => {event.preventDefault(); void run('reset', async () => {await get().resetPassword(staging ? newPassword : 'exemplo-sintetico-456'); setPassword(staging ? '' : 'exemplo-sintetico-456'); setNewPassword(''); setStage('entry'); setIntent('login'); setSuccess('Senha atualizada. Entre com sua nova senha.');});}}>
        {staging && <><label htmlFor="adult-new-password">Nova senha</label><input id="adult-new-password" type="password" autoComplete="off" maxLength={128} value={newPassword} onChange={event => setNewPassword(event.target.value)} aria-describedby="adult-new-password-help" /><p id="adult-new-password-help" className="adult-hint">Pelo menos 16 caracteres. Não reutilize sua senha pessoal.</p></>}
        <button type="submit" className="adult-primary" disabled={busy || (!!staging && !stagingPassword(newPassword))}>Salvar nova senha</button>
      </form>}

      {stage === 'accept' && <fieldset disabled={busy}>
        <legend>Suas escolhas importam</legend>
        <label className="adult-check"><input type="checkbox" checked={terms} onChange={event => setTerms(event.target.checked)} /> Aceito os termos de ensaio</label>
        <label className="adult-check"><input type="checkbox" checked={privacy} onChange={event => setPrivacy(event.target.checked)} /> Aceito a privacidade de ensaio</label>
        <label htmlFor="adult-journey">Jornada</label><select id="adult-journey" value={journey} onChange={event => setJourney(event.target.value as Journey)}><option value="FAMILY">Familiar</option><option value="PRO_INFO">Profissional</option></select>
        <button className="adult-primary" disabled={!terms || !privacy} onClick={() => void run('access', () => controller.current!.enter(alias, journey, terms, privacy))}>Continuar</button>
      </fieldset>}
      {stage === 'welcome' && <><h2>{state.kind === 'FAMILY' ? 'Seu espaço de cuidado' : 'Informações profissionais'}</h2>{staging?<React.Suspense fallback={<p role="status">Carregando rede de cuidado…</p>}><SyntheticCareWorkspace port={get()} canCreate={state.kind==='FAMILY'} onAccessFailure={()=>showFailure(new IdentityFailure('ACCESS_DENIED'))}/></React.Suspense>:<p>Este é um espaço de testes. Nenhum perfil infantil está disponível.</p>}{state.kind === 'FAMILY' && <button disabled={busy} className="adult-secondary" onClick={() => void run('access', () => get().readSpace(state.space.space_id!))}>Revalidar espaço</button>}</>}
      {stage !== 'entry' && <button disabled={busy} className="adult-secondary adult-exit" onClick={() => void leave()}>{protectedBoundary.current || (port.current !== null && port.current.authenticatedContext() !== 'NONE') ? 'Encerrar sessão' : 'Voltar para entrar'}</button>}
      <p className="adult-footer">Você escolhe o ritmo. O cuidado começa pela escuta.</p>
    </section>
  </main>;
}
