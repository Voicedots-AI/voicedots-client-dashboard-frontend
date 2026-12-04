import {test,expect} from '@playwright/test';
test('Students tab and filters are available inside ERP',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('access_token','test'));
 await page.route(/\/v[13]\//,route=>{
 const p=new URL(route.request().url()).pathname;
 const data:Record<string,unknown>={'/v1/users/me':{user_id:'client',name:'Manager',email:'test@example.edu'},'/v3/college/access':{enabled:true,college_id:'college',college_name:'Example'},'/v3/college/erp/me':{role:'institution_admin',permissions:['*'],assignments:[]},'/v3/college/erp/students':{items:[{id:'student',full_name:'Example Student',roll_number:'001',department_code:'CSE',batch_label:'2023-2027'}]}};
 return route.fulfill({json:data[p]||{items:[]}});
 });
 await page.goto('/dashboard/erp');
 await page.getByRole('navigation',{name:'ERP sections'}).getByRole('button',{name:'Students',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Students',exact:true})).toBeVisible();
 await expect(page.getByLabel('Student subject filter')).toBeVisible();
 await expect(page.getByRole('button',{name:'Open profile',exact:true})).toBeVisible();
 await page.screenshot({path:'/root/voicedots/reports/simple-upload-review/erp-students-preview.png',fullPage:true});
});
