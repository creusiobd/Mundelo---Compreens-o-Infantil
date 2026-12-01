import {test,expect,type Page} from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
const origin='https://mundelo-fixture.onrender.com';
async function virtual(page:Page,host=origin,signup?:(body:Record<string,unknown>)=>void){
 const unexpected:string[]=[];
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(signup&&u.origin==='https://qopxjinlcravchuignuk.supabase.co'&&u.pathname==='/auth/v1/signup'){signup(route.request().postDataJSON());await route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({msg:'Synthetic denial'})});return;}
  if(u.origin!==host){unexpected.push(u.origin);await route.abort();return;}
  const pathname=u.pathname==='/'?'/adult/index.html':u.pathname;
  const file=path.resolve('dist-onb-staging','.'+pathname);
  if(!file.startsWith(path.resolve('dist-onb-staging')+path.sep)){await route.abort();return;}
  try{await route.fulfill({status:200,path:file,contentType:file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'text/javascript'});}
  catch{await route.abort();}
 });
 return unexpected;
}
test('compiled staging uses private blank password field and exact identity selection',async({page})=>{
 const unexpected=await virtual(page);
 await page.goto(origin+'/adult/index.html');
 await expect(page.getByRole('heading',{name:'MUNDELO | Homologação adulta HTTPS'})).toBeVisible();
 await expect(page.getByLabel('Senha sintética',{exact:true})).toHaveAttribute('type','password');
 await expect(page.getByLabel('Senha sintética',{exact:true})).toHaveValue('');
 await page.getByLabel('Senha sintética',{exact:true}).fill('private-synthetic-fixture-value');
 await page.reload();await expect(page.getByLabel('Senha sintética',{exact:true})).toHaveValue('');
 await expect(page.getByRole('heading',{name:'Identidade sintética',exact:true})).toBeFocused();
 await page.keyboard.press('Tab');await expect(page.getByLabel('Identidade',{exact:true})).toBeFocused();
 expect(await page.evaluate(()=>[localStorage.length,sessionStorage.length])).toEqual([0,0]);
 expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
 expect(unexpected).toEqual([]);
});
test('another HTTPS origin cannot reuse compiled staging configuration',async({page})=>{
 const other='https://other-fixture.onrender.com',unexpected=await virtual(page,other);
 await page.goto(other+'/adult/index.html');
 await expect(page.getByRole('heading',{name:'Homologação indisponível'})).toBeVisible();
 expect(unexpected).toEqual([]);
});
test('staging return without PKCE context is blocked and removed from URL',async({page})=>{
 const unexpected=await virtual(page);
 await page.goto(origin+'/adult/callback.html?code=synthetic-no-context');
 await expect(page.getByRole('alert')).toBeVisible();
 expect(new URL(page.url()).search).toBe('');
 expect(unexpected).toEqual([]);
});

test('private staging password goes only to the pinned synthetic signup and clears on error',async({page})=>{
 const sent:Record<string,unknown>[]=[];const unexpected=await virtual(page,origin,body=>sent.push(body));
 await page.goto(origin+'/adult/index.html');
 await page.getByLabel('Senha sintética',{exact:true}).fill('private-synthetic-fixture-value');
 await page.getByRole('button',{name:'Cadastrar',exact:true}).click();
 await expect(page.getByRole('alert')).toBeVisible();
 expect(sent.length).toBe(1);expect(sent[0].email==='adulto-a@example.invalid').toBe(true);expect(sent[0].password==='private-synthetic-fixture-value').toBe(true);
 await expect(page.locator('body')).not.toContainText('private-synthetic-fixture-value');
 expect(await page.evaluate(()=>[localStorage.length,sessionStorage.length])).toEqual([0,0]);expect(unexpected).toEqual([]);
});
