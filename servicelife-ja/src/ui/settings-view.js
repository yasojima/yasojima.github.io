import { el } from './elements.js';

export const settingRoutes=['/settings/holidays/','/settings/review-links/','/settings/tech-permissions/'];
export function settingsView(snapshot,path,role) {
  const calendars=[];
  const root=el('section',{class:'settings-content','data-setting-route':path});
  const description=text=>el('p',{class:'setting-description',text});
  const panel=(title,subtitle,...content)=>el('section',{class:'setting-panel'},el('h3',{},title),subtitle?description(subtitle):null,...content);
  const heading=(title,note)=>{root.append(el('h2',{text:title}),description(note));return title;};
  const field=(name,label,value='',options={})=>{
    const {type='text',help,id=name,...attributes}=options;
    const input=el('input',{name,id,type,value,...attributes});
    const box=el('div',{class:'setting-field'},el('label',{for:id,text:label}),input,help?el('small',{text:help}):null);
    return{box,input};
  };
  const calendar=input=>{input.dataset.date='true';calendars.push(input);return input;};
  const form=(...children)=>el('form',{autocomplete:'off',onsubmit:event=>event.preventDefault()},...children);
  const save=label=>el('button',{type:'submit',class:'primary',text:label||'保存'});
  let title;
  if(path==='/settings/holidays/') {
    root.classList.add('setting-narrow');
    title=heading('会社の休業日',"Days the whole company is closed. On a holiday, no technician is offered for new bookings — the scheduler skips the day for everyone. For one person's PTO or a partial-day block, use 休暇 on that user's page under 利用者アカウント.");
    const name=field('name','Name (optional)','',{maxlength:200,placeholder:'e.g. Thanksgiving'});
    const start=field('start_date','開始日','',{required:''}),end=field('end_date','End date (optional)');
    calendar(start.input);calendar(end.input);
    root.append(panel('Add a holiday','Pick one day, or a start and end date for a multi-day closure.',form(el('div',{class:'holiday-fields'},name.box,start.box,end.box,save('Add holiday')))));
    const rows=snapshot.holidays.map(record=>{
      const [year,month,day]=record.date.split('-').map(Number);
      return el('tr',{class:record.past?'holiday-past':''},el('td',{},record.name,record.past?el('span',{class:'holiday-badge',text:'PAST'}):null),
        el('td',{text:year+'年'+month+'月'+day+'日'}),el('td',{},form(el('button',{type:'submit',class:'danger',text:'削除'}))));
    });
    root.append(panel('Scheduled holidays','',el('div',{class:'table-scroll'},el('table',{class:'holiday-table'},el('thead',{},el('tr',{},['HOLIDAY','DATES',''].map(text=>el('th',{text})))),el('tbody',{},rows)))));
  }else if(path==='/settings/tech-permissions/') {
    root.classList.add('setting-narrow');
    title=heading('Technician Permissions','Controls what techs can do from the /my-day/ self-service surface.');
    const toggle=el('input',{id:'tp-toggle',name:'allow_tech_self_scheduling',type:'checkbox',checked:snapshot.technician.selfScheduling});
    const window=field('start_window_minutes','',snapshot.technician.startWindow,{type:'number',min:0,max:120,step:1});
    root.append(form(panel('Self-scheduling','Lets technicians create their own appointments from /my-day/.',el('label',{class:'setting-toggle'},toggle,
      el('span',{},el('strong',{text:'Allow techs to self-schedule appointments'}),description('When ON, technicians can create appointments for themselves only. Senior techs can also create appointments for techs they manage (via direct_reports). When OFF, only company_admin / csr / tech_manager can create appointments.')))),
      panel('Start Job window','How early a tech can tap "Start Job" before the scheduled time.',el('div',{class:'setting-number'},window.input,el('label',{for:'start_window_minutes',text:'minutes (range 0 – 120; default 30)'})),
        el('p',{class:'setting-window-help',text:'Techs can tap Start Job this many minutes before their scheduled appointment time. Set to 0 to require techs to start AT the scheduled time.'})),save()));
  }else if(path==='/settings/review-links/') {
    const data=snapshot.reviews;
    title=heading('Review Link Routing','Where customers land when they tap "Leave a Review" in the post-job follow-up. Used by Tech-view T11 (Send Review Link).');
    const google=field('google_url','Google review URL',data.google,{id:'rl-google',type:'url',placeholder:'https://g.page/r/...',help:'Open Google → your business → 3-dot menu → Get more reviews → Share review form.'});
    const yelp=field('yelp_url','Yelp review URL',data.yelp,{id:'rl-yelp',type:'url',placeholder:'https://www.yelp.com/biz/your-slug',help:'Use the public business listing page, not the dashboard URL.'});
    const radios=(name,values,current)=>el('div',{class:'setting-radios'},values.map(([value,label])=>el('label',{},el('input',{type:'radio',name,value,checked:value===current}),el('span',{text:label}))));
    const strategy=radios('rotation_strategy',[
      ['google_only','Google only — always Google.'],['yelp_only','Yelp only — always Yelp.'],['alternate','Alternate — alternates per send (requires both URLs).'],['weighted_least_recent','Weighted least-recent — picks the platform with the fewest recent sends (requires both URLs).']],data.strategy);
    const template="Hi {first_name}, thanks for letting {tenant_name} take care of your home. If you've got 30 seconds, would you leave us a quick review? {review_url}";
    // The saved preview does not change as draft URLs or strategy radios change.
    const preview=template.replace('{first_name}','Pat').replace('{tenant_name}',data.tenant).replace('{review_url}',data.google);
    root.append(form(panel([el('span',{text:'Review URLs'}),' ',el('span',{class:'setting-badge',text:'設定済み'})],'Paste the full landing URL from each platform.',google.box,yelp.box),
      panel('Rotation strategy','How the system picks Google vs Yelp on each send.',strategy),
      panel('Default channel','SMS or email when a tech triggers Send Review Link.',radios('channel',[['sms','SMS'],['email','メールアドレス']],data.channel)),
      panel('Preview','How the message will read with your tenant name and sample customer.',el('pre',{class:'review-template',text:template}),el('p',{class:'review-preview',text:preview})),
      panel('Stats — last 30 days','Counts how many review-link sends came out of this tenant.',el('div',{class:'review-stats'},
        [[data.stats.total,'TOTAL SENT'],[data.stats.per_platform.google,'GOOGLE'],[data.stats.per_platform.yelp,'YELP'],[data.stats.per_channel.sms,'SMS'],[data.stats.per_channel.email,'メールアドレス']].map(([value,label])=>el('div',{},el('strong',{text:value}),el('span',{text:label}))))),save()));
  }else throw Error('Unknown settings view');
  return {node:root,title,compactHeader:true,mount(){for(const input of calendars){input._calendar=globalThis.flatpickr(input,{locale:'ja',dateFormat:'Y-m-d',altInput:true,altFormat:'Y年m月d日',allowInput:true,disableMobile:true});}},dispose(){for(const input of calendars)input._calendar?.destroy();}};
}
