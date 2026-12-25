// What 地図 needs of each person's phone. The staff list has no column for it yet, so the kind and the number here are samples; in
// production the kind comes from the list, the place from the app (iPhone) or the buttons pressed in the browser (Android).
const ANDROID=new Set(['Kevin Doyle','Olivia Chen','Ethan Brooks','Mia Thompson','Lucas Reid','Zoe Clarke']);
export const phoneOf=name=>ANDROID.has(name)?'android':'iphone';
export const telOf=id=>'+61 4 5550 0'+String(200+(Number(String(id).split('-')[1])||0));
// 名前|日付 → {denied:true} (the place is not allowed) or {lost:'10:26'} (nothing came since).
export const TROUBLE={};
export const troubleOf=(name,date)=>TROUBLE[name+'|'+date]||null;
