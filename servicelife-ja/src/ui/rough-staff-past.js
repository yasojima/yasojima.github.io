// The sample's records before 2026-09-07 (rough-staff.js has the ones after), so 勤怠管理's 年 and 集計レポート's 勤怠 have every
// month to show and the period before to compare with. Sample rows only. In production all of these come from the server.
// The first day of the sample's punches (rough-staff.js PUNCHES): the days before have marks and leaves only.
export const PUNCHED_FROM='2026-11-23';
// Each string is one year, a digit per month (January first): how many days of that month have the mark.
const COUNTS={
 late:{2025:{'Jordan Rivera':'010010000100','Lucas Reid':'001001000010','Noah Patel':'010100100000','Kevin Doyle':'000010000001','Alex Morgan':'000000100000','Ethan Brooks':'010000000010','Chloe Martin':'000100000100','Olivia Chen':'000000001000','Marcus Bell':'100000010000','Oscar Hughes':'000010000010','Jack Wilson':'001000100100'},
  2026:{'Jordan Rivera':'01010010','Lucas Reid':'10100101','Noah Patel':'23211211','Kevin Doyle':'00101021','Alex Morgan':'01000010','Ethan Brooks':'00100100','Chloe Martin':'00010001','Olivia Chen':'00010000','Marcus Bell':'10000000','Oscar Hughes':'10010000','Jack Wilson':'01001000','Leo Turner':'00100000'}},
 absent:{2025:{'Mia Thompson':'000100100000','Grace Kim':'001000000100','Jordan Rivera':'000000010000','Zoe Clarke':'010000001000'},
  2026:{'Mia Thompson':'01000100','Grace Kim':'00100121','Jordan Rivera':'00100000','Zoe Clarke':'00010000','Priya Nair':'00001000'}},
 noshow:{2025:{'Jordan Rivera':'000100000000','Chloe Martin':'000000100000'},2026:{'Jordan Rivera':'00001000','Ethan Brooks':'01000000'}},
 sick:{2025:{'Henry Scott':'000001200000','Ruby Evans':'010000100000','Olivia Chen':'000000020000','Liam Walker':'000010000000'},
  2026:{'Olivia Chen':'00030000','Henry Scott':'00000210','Ruby Evans':'01000100','Mia Thompson':'10000020','Liam Walker':'00000100','Priya Nair':'00100000','Leo Turner':'00002000','Zoe Clarke':'00000010'}}};
const WHY={late:'遅れると本人から連絡がありました。',absent:'急な用事のため休むと本人から連絡がありました。',noshow:'連絡がなく、電話にも出ませんでした。',sick:'体調不良のため休むと本人から連絡がありました。'};
const MIN=[10,20,15,30,25];
// [name, from, to, kind]: 休暇 approved and taken.
const LEAVES=[['Olivia Chen','2026-04-07','2026-04-17','annual'],['Priya Nair','2026-08-03','2026-08-14','annual'],['Alex Morgan','2026-01-12','2026-01-16','annual'],
 ['Kevin Doyle','2026-08-24','2026-09-04','annual'],['Henry Scott','2026-05-18','2026-05-22','annual'],['Jack Wilson','2026-07-07','2026-07-18','annual'],['Grace Kim','2026-03-16','2026-03-20','annual'],
 ['Oscar Hughes','2026-06-22','2026-06-26','annual'],['Liam Walker','2026-06-08','2026-06-19','annual'],['Leo Turner','2026-02-16','2026-02-19','annual'],['Zoe Clarke','2026-08-19','2026-08-22','annual']];
const pad=n=>String(n).padStart(2,'0'),key=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const daysOf=(from,to)=>{const out=[];for(const d=new Date(from+'T12:00');key(d)<=to;d.setDate(d.getDate()+1))if(d.getDay())out.push(key(d));return out;}; // not on Sunday, the sample company's 定休日
// works(name, date): the person had a shift that day.
// The leave days: [[name, date, ask's ID]].
export const pastLeaveDays=works=>LEAVES.flatMap(([n,a,b],i)=>daysOf(a,b).filter(d=>works(n,d)).map(d=>[n,d,'K-P'+(i+1)]));
export const pastLeaves=()=>LEAVES.map(([name,from,to,kind],i)=>({id:'K-P'+(i+1),name,from,to,kind}));
// The marks, as rough-staff.js's samples: [name, date, kind, minutes, time put on, why]. Each on a day of its own.
export function pastMarks(works){
 const out=[],taken=new Set(pastLeaveDays(works).map(([n,d])=>n+'|'+d));
 for(const [kind,years] of Object.entries(COUNTS))for(const [y,people] of Object.entries(years))for(const [n,digits] of Object.entries(people))[...digits].forEach((c,m)=>{
  const free=daysOf(y+'-'+pad(m+1)+'-01',key(new Date(+y,m+1,0,12))).filter(d=>works(n,d)&&!taken.has(n+'|'+d));
  for(let i=0;i<+c;i++){const date=free[Math.floor((i+0.5)*free.length/+c)];if(!date)continue;taken.add(n+'|'+date);
   const min=kind==='late'?MIN[(m+i+n.length)%MIN.length]:0;out.push([n,date,kind,min,+new Date(date+'T07:30'),(min?min+'分':'')+WHY[kind]]);}});
 return out;
}
