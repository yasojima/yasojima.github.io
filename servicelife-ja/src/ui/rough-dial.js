import {countryRule} from './rough-country.js';
// A phone number as it is typed to look for it: without spaces and signs, and the domestic way (0…) for a number kept with its
// country code (+61 …). Used by every search box that looks in phone numbers.
export const digits=s=>(s||'').replace(/[^0-9]/g,'');
// The one form two numbers are compared in, to tell whether they are the same (sameCustomer・確認事項): a number of the business's own country is
// the same with its country code (+61 2 …, 0061 2 …, 0011 61 2 …, 61 2 …), in the domestic way (02 …) and without the 0 a spreadsheet drops.
export function dialKey(v){
 const t=(v||'').normalize('NFKC').trim(),d=digits(t),own=countryRule('dial'),abroad=countryRule('abroad'),fits=n=>countryRule('local').includes(n.length);
 const n=/^\+/.test(t)?d:d.startsWith(abroad+own)?d.slice(abroad.length):d.startsWith('00')&&!d.startsWith(abroad)?d.slice(2):d.startsWith(own)&&fits(d.slice(own.length))?d:'';
 if(!n)return d[0]!=='0'&&fits(d)?'0'+d:d;return n.startsWith(own)?'0'+n.slice(own.length).replace(/^0/,''):'+'+n;
}
// 3 digits or more, and nothing but a number: a word with digits in it is not one.
export function dialHas(phone,q){
 const t=(q||'').normalize('NFKC').trim(),d=digits(t),p=digits(phone);
 if(d.length<3||!/^[+()\d\s.\-‐-―ー]+$/.test(t))return false;
 return p.includes(d)||/^\s*\+/.test(phone||'')&&('0'+p.slice(2)).startsWith(d);
}
