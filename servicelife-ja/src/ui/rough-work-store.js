// Lists that 設定 owns and the work screens read: 経費の種類と承認先 (経費) and
// 社内チャットのグループ (社内チャット). Changed in place, so a screen that imported them sees the
// change. Sample rows only, kept in this browser tab and written only when changed.
const STORE='sukimakun-preview-work-1';
const fresh=()=>({
 kinds:['燃料（ガソリン代）','車両の整備','処分費','消耗品','広告','事務所の家賃','通信費'],
 routes:['責任者','経理部'],
 // members null = everyone. 全体のお知らせ (fixed) is always everyone and cannot be deleted.
 groups:[
  {id:'all',label:'全体のお知らせ',about:'会社全体へのお知らせ。休み・決まりごとの連絡はここに書きます。',members:null,fixed:true},
  {id:'genba',label:'現場',about:'現場の連絡（車両・鍵・資材・作業の引き継ぎ）。',members:null},
  {id:'office',label:'事務',about:'経費・請求・お客様への連絡など、事務の連絡。',members:null},
 ],
 next:1,
});
export const work=(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||fresh();}catch{return fresh();}})();
export const keepWork=()=>{try{sessionStorage.setItem(STORE,JSON.stringify(work));}catch{/* kept until reload */}dispatchEvent(new Event('rough-work'));};
export const newGroupId=()=>'g'+work.next++;
