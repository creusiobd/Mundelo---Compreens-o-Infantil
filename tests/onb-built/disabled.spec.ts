import {test,expect} from '@playwright/test';
test('configuração ausente bloqueia identidade sem rede Auth',async({page})=>{
 const calls:string[]=[];page.on('request',r=>{if(r.url().includes(':54321'))calls.push(r.method());});
 await page.goto('/adult/index.html');
 await expect(page.getByRole('heading',{name:'Homologação indisponível'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Criar conta',exact:true})).toHaveCount(0);
 expect(calls).toEqual([]);
});
