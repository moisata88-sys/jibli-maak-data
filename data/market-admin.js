/* Load inside existing admin page, not as a separate login. */
async function marketAdminFees(snapshot) {
  if (!await admOk(ADM)) { ADM=''; store.set('jb-adm',''); admin(); return; }
  if (!snapshot || !snapshot.settings) { modal(head('🛠 إدارة خدمات السوق')+'<p id="market-result" role="status">بيانات السوق غير متاحة. حدّث الموقع.</p><button class="btn ghost" id="market-back">رجوع للمدير</button>'); document.getElementById('market-back').onclick=()=>adminSheet(); return; }
  const fields={FirstKm:'أجرة أول كيلو',ExtraKm:'أجرة الكيلو الإضافي',Bakery:'المخابز',Produce:'الخضار والفواكه',Restaurant:'المطاعم',Meat:'اللحوم',Poultry:'الدواجن',Special:'الطلبات الخاصة',SmallOrder:'طلب أقل من 3 دنانير',MediumOrder:'طلب من 3 إلى أقل من 5'};
  const s=snapshot.settings;
  modal(head('🛠 إدارة خدمات السوق')+
    Object.entries(fields).map(([k,label])=>'<label>'+label+'<input id="market-'+k+'" type="number" min="0" max="100" step="0.001" value="'+esc(Number(s[k]).toFixed(3))+'"></label>').join('')+
    '<label>تقريب المسافة<select id="market-mode"><option value="0">بدون تقريب</option><option value="1">أقرب 0.1 كم</option><option value="2">لأعلى كيلو</option></select></label>'+
    '<button class="btn" id="market-save">إرسال التعديل للمحل</button><p id="market-result" role="status"></p><h3>طلبات السوق</h3>'+
    (Array.isArray(snapshot.orders)?snapshot.orders.map(o=>'<p>'+esc(String(o.number||''))+' — '+esc(String(o.status||''))+'</p>').join('')||'<p>لا توجد طلبات</p>':'<p>بيانات الطلبات غير متاحة</p>')+
    '<button class="btn ghost" id="market-back">رجوع للمدير</button>');
  document.getElementById('market-mode').value=String(s.DistanceMode);
  document.getElementById('market-back').onclick=()=>adminSheet();
  const btn=document.getElementById('market-save');
  btn.onclick=async()=>{
    if(!await admOk(ADM)){ADM='';store.set('jb-adm','');admin();return;}
    const next={};
    for(const k of Object.keys(fields)){
      const input=document.getElementById('market-'+k);
      if(!input.value||!input.checkValidity()){input.reportValidity();return;}
      next[k]=Number(input.value);
    }
    next.DistanceMode=Number(document.getElementById('market-mode').value);
    btn.disabled=true;
    try {
      const sent=await admSend([{a:'market-settings',c:'',v:JSON.stringify(next),n:'رسوم خدمات السوق'}]);
      document.getElementById('market-result').textContent=sent?'انبعت للمحل، بانتظار التطبيق':'تعذر الإرسال';
    } finally {btn.disabled=false;}
  };
}

/* Host calls this from its existing authenticated adminSheet. */
function marketAdminButton(snapshotProvider) {
  const button=document.createElement('button');
  button.type='button';button.className='btn';button.textContent='🛠 إدارة خدمات السوق';
  button.onclick=async()=>{if(!await admOk(ADM)){ADM='';store.set('jb-adm','');admin();return;}try {await marketAdminOpen(await snapshotProvider());} catch(e) {marketAdminError(e);modal(head('إدارة خدمات السوق')+'<p role="alert">ما قدرت أفتح بيانات السوق. تأكد من مفتاح الإدارة أو حدّث الموقع</p><button class="btn ghost" id="market-back">رجوع للمدير</button>');document.getElementById('market-back').onclick=()=>adminSheet();}};
  return button;
}
async function marketAdminOpen(snapshot) {
  if(!await admOk(ADM)){ADM='';store.set('jb-adm','');admin();return;}
  if(!snapshot||!snapshot.settings){await marketAdminFees(snapshot);return;}
  try{await marketReconcileOptions(snapshot);}catch(e){marketAdminError(e);}
  const sections=[['readiness','قائمة الجاهزية'],['controls','تشغيل الخدمات وصلاحية الأسعار'],['sources','المصادر والمحلات'],['items','الأصناف والمنيو'],['prices','أسعار اليوم'],['options','خيارات الزبون (دجاج، لحمة، مطاعم)'],['preorder','الطلب المسبق'],['policies','الربح والهوامش'],['stock','حالات التوريد والمخزون'],['fees','الرسوم والتوصيل'],['procurement','إعدادات البديل والتوريد']];
  modal(head('إدارة خدمات السوق')+'<div dir="rtl" >'+
    sections.filter(([id])=>id==='readiness'||id==='controls'||id==='sources'||id==='items'||id==='prices'||id==='options'||id==='preorder'||id==='fees'||(id==='procurement'&&Object.hasOwn(snapshot,'procurementSettings'))).map(([id,label])=>'<button type="button" class="btn ghost" id="market-tab-'+id+'">'+label+'</button>').join('')+
    '<button type="button" class="btn ghost" id="market-tab-demo">🧪 منيو تجريبي (أصناف وأسعار تجريبية)</button>'+
    '<p role="status" id="market-result"></p><button class="btn ghost" id="market-back">رجوع للمدير</button></div>');
  document.getElementById('market-tab-demo').onclick=()=>marketAdminDemo(snapshot);
  document.getElementById('market-back').onclick=()=>adminSheet();
  document.getElementById('market-tab-readiness').onclick=()=>marketAdminReadiness(snapshot);
  document.getElementById('market-tab-options').onclick=()=>marketOptionItems(snapshot,false);
  document.getElementById('market-tab-preorder').onclick=()=>marketPreorderItems(snapshot);
  document.getElementById('market-tab-prices').onclick=()=>marketAdminPrices(snapshot);
  document.getElementById('market-tab-controls').onclick=()=>marketAdminControls(snapshot);
  document.getElementById('market-tab-fees').onclick=()=>marketAdminFees(snapshot);
  const procurementButton=document.getElementById('market-tab-procurement');
  if(procurementButton)procurementButton.onclick=()=>marketAdminProcurement(snapshot);
  for(const [id,label] of sections.filter(x=>x[0]==='sources'||x[0]==='items')){
    document.getElementById('market-tab-'+id).onclick=()=>{
      if(id==='sources'){marketAdminSources(snapshot);return;}
      if(id==='items'){marketAdminItems(snapshot);return;}
      const rows=id==='sources'?snapshot.sources:id==='items'?snapshot.items:null;
      modal(head(label)+'<div dir="rtl">'+(Array.isArray(rows)?rows.map(x=>'<p>'+esc(String(x.Name||''))+' — '+(id==='sources'&&x.Active===false?'موقّف':x.Available?'متوفر حاليًا':'مش متوفر اليوم')+'</p>').join('')||'<p>لا توجد بيانات</p>':'<p>هذه الوظيفة غير مربوطة بعد.</p>')+'<button class="btn ghost" id="market-home">رجوع لخدمات السوق</button></div>');
      document.getElementById('market-home').onclick=()=>marketAdminOpen(snapshot);
    };
  }
}

/* Existing owner AES-GCM envelope: 12-byte IV followed by ciphertext and tag. */
async function marketAdminDecrypt(encoded) {
 try {
  if(!await admOk(ADM)) throw new Error('مفتاح الإدارة غير صالح');
  const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  if(bytes.length<28) throw new Error('بيانات السوق غير صالحة');
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('jm-market|'+ADM));
  const key=await crypto.subtle.importKey('raw',digest,'AES-GCM',false,['decrypt']);
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),tagLength:128},key,bytes.slice(12));
  const snapshot=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plain));
  if(!snapshot||typeof snapshot!=='object'||!snapshot.settings)throw new Error('بيانات السوق غير مكتملة');
  return snapshot;
 } catch(e) {marketAdminError(e);throw new Error('ما قدرت أفتح بيانات السوق. تأكد من مفتاح الإدارة أو حدّث الموقع');}
}

/* v0.17.98: صورة من الكاميرا أو المعرض ← jpeg مصغّر (أطول ضلع 640) */
function marketPickImage(file){return new Promise((ok,no)=>{if(!file){ok('');return}const u=URL.createObjectURL(file),im=new Image();im.onload=()=>{const k=Math.min(1,640/Math.max(im.width,im.height)),cv=document.createElement('canvas');cv.width=Math.round(im.width*k);cv.height=Math.round(im.height*k);const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);g.drawImage(im,0,0,cv.width,cv.height);URL.revokeObjectURL(u);ok(cv.toDataURL('image/jpeg',0.85))};im.onerror=()=>{URL.revokeObjectURL(u);no(new Error('img'))};im.src=u})}
function marketAdminError(e){console.warn('Market admin error',e instanceof Error?e.name:'Error');}
function marketAdminSources(snapshot){
  if(!Array.isArray(snapshot.sources)){modal(head('المصادر')+'<p>حدّث بيانات السوق أولاً</p><button class="btn ghost" id="market-home">رجوع</button>');document.getElementById('market-home').onclick=()=>marketAdminOpen(snapshot);return;}
  modal(head('المحلات والشركاء')+'<button class="btn" id="market-add-source">➕ إضافة محل</button>'+marketSourceRows(snapshot).map((x,i)=>'<p>'+esc(String(x.Name))+' — '+(x.Active===false?'موقّف':x.Available===false?'مش متوفر اليوم':'متوفر حاليًا')+(marketPendingSources.has(x.Id)?' — ⏳ بانتظار التطبيق':' <button class="btn ghost" id="market-source-'+i+'">تعديل</button>')+'</p>').join('')+'<button class="btn ghost" id="market-home">رجوع</button>');
  document.getElementById('market-home').onclick=()=>marketAdminOpen(snapshot);
  document.getElementById('market-add-source').onclick=()=>marketAdminSourceEdit(snapshot,null);
  marketSourceRows(snapshot).forEach((x,i)=>{const b=document.getElementById('market-source-'+i);if(b)b.onclick=()=>marketAdminSourceEdit(snapshot,x);});
}
function marketAdminSourceEdit(snapshot,source,draft=null,approvedName=null){
  const services=snapshot.services;
  if(!Array.isArray(services)||!services.length){modal(head('المصادر')+'<p>بيانات أنواع الخدمات غير متاحة. حدّث الموقع.</p><button class="btn ghost" id="market-home">رجوع</button>');document.getElementById('market-home').onclick=()=>marketAdminSources(snapshot);return;}
  modal(head(source?'تعديل محل':'إضافة محل')+'<label>اسم المحل<input id="market-source-name" maxlength="60" required></label><label>نوع الخدمة<select id="market-source-service">'+services.map((x,i)=>'<option value="'+i+'">'+esc(String(x.label))+'</option>').join('')+'</select></label><label><input type="checkbox" id="market-source-active">شغّال (شريك فعّال)</label><label><input type="checkbox" id="market-source-available">متوفر اليوم</label><label><input type="checkbox" id="market-source-partner">🤝 يبين للزبون كشريك باسمه ولوجو وصفحة خاصة</label><label>🖼 لوجو المحل (اختياري)<input type="file" accept="image/*" id="market-source-logo"></label>'+(source&&source.Logo?'<p class="fine">في لوجو محفوظ. اختار صورة جديدة بس إذا بدك تغيّره.</p>':'')+'<button class="btn" id="market-source-save">إرسال التعديل للمحل</button><p role="status" id="market-result"></p><button class="btn ghost" id="market-home">رجوع</button>');
  const el=id=>document.getElementById('market-'+id);
  el('source-name').value=draft?.Name??source?.Name??'';
  el('source-service').value=String(draft||source?services.findIndex(x=>x.value===(draft||source).Service):0);
  if(source&&el('source-service').selectedIndex<0)el('result').textContent='نوع الخدمة القديم مش موجود، اختار نوع';
  el('source-active').checked=(draft||source)?.Active!==false;el('source-available').checked=(draft||source)?.Available!==false;el('source-partner').checked=(draft||source)?.DisplayPartner===true;
  el('home').onclick=()=>marketAdminSources(snapshot);
  const id=draft?.Id||source?.Id||crypto.randomUUID();
  el('source-save').onclick=async()=>{
    if(!await admOk(ADM)){ADM='';store.set('jb-adm','');admin();return;}
    const name=el('source-name').value.trim(),service=services[Number(el('source-service').value)];
    if(!service||el('source-service').selectedIndex<0){el('result').textContent=source?'نوع الخدمة القديم مش موجود، اختار نوع':'اختار نوع الخدمة';return;}
    if(!name||name.length>60){el('result').textContent='أدخل اسمًا من 1 إلى 60 حرفًا';return;}
    const next={...(source||{DisplayPartner:false}),Id:id,Name:name,Service:service.value,Active:el('source-active').checked,Available:el('source-available').checked,DisplayPartner:el('source-partner').checked};
    let logo='';try{logo=await marketPickImage(el('source-logo').files?.[0]);}catch(e){el('result').textContent='الصورة ما انقرت، جرّب صورة ثانية';return;}
    if(logo)next.ImgHash=await sha(logo);
    if(!source&&approvedName!==marketSourceName(name)&&marketSourceRows(snapshot).some(x=>marketSourceName(x.Name)===marketSourceName(name))){
      modal(head('اسم مصدر مشابه')+'<p>في مصدر بنفس الاسم: '+esc(name)+'</p><button class="btn" id="market-confirm-add">أضف رغم ذلك</button><button class="btn ghost" id="market-confirm-back">رجوع</button>');
      document.getElementById('market-confirm-add').onclick=()=>marketAdminSourceEdit(snapshot,null,next,marketSourceName(name));
      document.getElementById('market-confirm-back').onclick=()=>marketAdminSourceEdit(snapshot,null,next);return;
    }
    const btn=el('source-save'),result=el('result');btn.disabled=true;
    try{const sent=await admSend([{a:'market-source',c:id,v:JSON.stringify(next),n:'تعديل محل السوق'}],logo?{img:logo}:{});result.textContent=sent?'انبعت للمحل، بانتظار التطبيق':'تعذر الإرسال';if(sent){marketPendingSources.set(id,next);}else btn.disabled=false;}
    catch(e){marketAdminError(e);result.textContent='تعذر الإرسال';btn.disabled=false;}
  };
}

const marketPendingSources=new Map();
function marketSourceName(name){return String(name||'').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').trim().replace(/\s+/g,' ').split(' ').map(w=>w.replace(/^ال(?=.)/,'')).join(' ').toLowerCase();}
function marketSourceRows(snapshot){const rows=new Map(snapshot.sources.map(x=>[x.Id,x]));for(const [id,x] of marketPendingSources)rows.set(id,x);return [...rows.values()];}
// Host calls only for authenticated, final operation receipts.
function marketSourceReceipt(id,code){
  marketPendingSources.delete(id);
  return code==='source-category-conflict'?'ما بنقدر نغيّر النوع، في أصناف مربوطة فيه':code==='saved'?'انحفظ ✓':code==='audit-failed'?'انحفظ ✓ والسجل فشل ⚠':'تعذر تطبيق التعديل';
}

function marketAdminItems(snapshot){
  if(!Array.isArray(snapshot.items)||!Array.isArray(snapshot.sources)){modal(head('الأصناف والمنيو')+'<p>حدّث بيانات السوق أولاً</p><button class="btn ghost" id="market-home">رجوع</button>');document.getElementById('market-home').onclick=()=>marketAdminOpen(snapshot);return;}
  modal(head('الأصناف والمنيو')+'<button class="btn" id="market-add-item">إضافة صنف</button>'+marketItemRows(snapshot).map((x,i)=>'<p>'+esc(String(x.Name))+' — '+esc(Number(x.PurchasePrice).toFixed(3))+' د.أ (سعر المصدر) — '+esc(String(snapshot.sources.find(s=>s.Id===x.SourceId)?.Name||'مصدر غير معروف'))+' — '+esc(['حبة','كيلو','عبوة بوزن تقديري'][x.Unit]||'وحدة غير معروفة')+' — '+(x.Available===false?'مش متوفر':'متوفر')+(marketPendingItems.has(x.Id)?' — ⏳ بانتظار التطبيق':' <button class="btn ghost" id="market-item-'+i+'">تعديل</button>')+'</p>').join('')+'<button class="btn ghost" id="market-home">رجوع</button>');
  document.getElementById('market-home').onclick=()=>marketAdminOpen(snapshot);
  document.getElementById('market-add-item').onclick=()=>marketAdminItemEdit(snapshot,null);
  marketItemRows(snapshot).forEach((x,i)=>{const b=document.getElementById('market-item-'+i);if(b)b.onclick=()=>marketAdminItemEdit(snapshot,x);});
}
function marketAdminItemEdit(snapshot,item){
  const sources=snapshot.sources;
  const options=sources.map((x,i)=>'<option value="'+i+'">'+esc(String(x.Name))+(x.Active===false?' (موقّف)':'')+'</option>').join('');
  modal(head(item?'تعديل صنف':'إضافة صنف')+'<label>اسم الصنف<input id="mi-name" maxlength="100"></label><label>المصدر الأساسي<select id="mi-source">'+options+'</select></label><label>المصدر البديل<select id="mi-alt"><option value="">بدون</option>'+options+'</select></label><label>التصنيف الفرعي<input id="mi-section"></label><label>سعر المصدر المعروض (د.أ)<input id="mi-price" type="number" min="0" step="0.001"></label><label>الوحدة<select id="mi-unit"><option value="0">حبة</option><option value="1">كيلو</option><option value="2">عبوة بوزن تقديري</option></select></label><label>وزن العبوة بالكيلو<input id="mi-weight" type="number" min="0.001" step="0.001"></label><label>أقصى وزن للطلب الواحد (كيلو) — للأصناف بالوزن<input id="mi-max" type="number" min="0.001" step="0.001"></label><label>تبويب الخضار والفواكه<select id="mi-tab"><option value="0">🍎 فواكه</option><option value="1" selected>🥒 خضار</option><option value="2">🌿 ورقيات وأعشاب</option><option value="3">⋯ مزيد</option></select></label><label>📷 صورة الصنف (اختياري)<input type="file" accept="image/*" id="mi-photo"></label>'+(item&&item.Photo?'<label><input type="checkbox" id="mi-nophoto">🗑 احذف الصورة الحالية</label>':'')+'<label>الوصف<textarea id="mi-desc"></textarea></label><label><input type="checkbox" id="mi-available">متوفر</label><label><input type="checkbox" id="mi-refrigerated">مبرّد</label><label><input type="checkbox" id="mi-preorder">يحتاج طلب مسبق</label><label>مدة التجهيز بالساعات<input id="mi-hours" type="number" min="0" max="8760" step="any"></label><p>إذا كان الطلب المسبق مفعّلًا والمدة فارغة، الصنف مخفي.</p><button class="btn" id="mi-save">إرسال التعديل للمحل</button><p role="status" id="mi-result"></p><button class="btn ghost" id="mi-back">رجوع</button>');
  const el=k=>document.getElementById('mi-'+k);
  el('name').value=item?.Name||'';el('source').value=String(item?sources.findIndex(x=>x.Id===item.SourceId):0);el('alt').value=item?.AlternativeSourceId?String(sources.findIndex(x=>x.Id===item.AlternativeSourceId)):'';
  el('section').value=item?.Subcategory||'';el('price').value=item?.PurchasePrice??'';if(item){el('price').readOnly=true;const note=document.createElement('p');note.textContent='غيّره من أسعار اليوم';el('price').parentElement.appendChild(note);}else{sources.forEach((x,i)=>{if(x.Active===false)el('source').options[i].disabled=true;});if(sources[el('source').selectedIndex]?.Active===false)el('source').selectedIndex=sources.findIndex(x=>x.Active!==false);}el('unit').value=String(item?.Unit??0);el('weight').value=item?.EstimatedPackageKg??'';el('desc').value=item?.Description||'';el('available').checked=item?.Available!==false;el('refrigerated').checked=item?.Refrigerated===true;
  el('preorder').checked=item?.RequiresPreorder===true;el('hours').value=item?.PreparationHours??'';el('max').value=item?.MaximumRequestedKg??'';{const sec=(snapshot.produceSections||[]).find(x=>x.Id===item?.SectionId);if(sec)el('tab').value=String(sec.Tab);}
  el('back').onclick=()=>marketAdminItems(snapshot);
  const id=item?.Id||crypto.randomUUID();
  el('save').onclick=async()=>{
    if(!await admOk(ADM)){ADM='';store.set('jb-adm','');admin();return;}
    const name=el('name').value.trim(),source=sources[Number(el('source').value)],alt=el('alt').value===''?null:sources[Number(el('alt').value)],unit=Number(el('unit').value),price=Number(el('price').value),weight=Number(el('weight').value);
    const result=el('result'),btn=el('save');
    const error=!name||name.length>100?'أدخل اسم الصنف من 1 إلى 100 حرف':!source||el('source').selectedIndex<0?'اختار المصدر الأساسي':!item&&source.Active===false?'المصدر الأساسي موقّف':el('alt').selectedIndex<0?'اختار المصدر البديل أو بدون':alt&&alt.Id===source.Id?'المصدر البديل لازم يختلف عن الأساسي':alt&&alt.Service!==source.Service?'المصدر البديل لازم يكون من نفس النوع':!el('price').value||!el('price').checkValidity()?'السعر لازم يكون غير سالب وبـ 3 خانات بحد أقصى':el('unit').selectedIndex<0?'اختار وحدة البيع':unit===2&&!el('weight').value?'اكتب وزن العبوة':unit===2&&!el('weight').checkValidity()?'وزن العبوة لازم يكون موجب وبـ 3 خانات بحد أقصى':null;
    if(error){result.textContent=error;return;}
    if(el('hours').validity.badInput||el('hours').value!==''&&(!el('hours').checkValidity()||Number(el('hours').value)<=0)){result.textContent='مدة التجهيز لازم تكون موجبة';return;}
    const next={...(item||{Sizes:[],Extras:[]}),Id:id,Name:name,Category:source.Service,SourceId:source.Id,AlternativeSourceId:alt?.Id??null,PurchasePrice:item?item.PurchasePrice:price,UpdatedAt:item?.UpdatedAt??new Date().toISOString(),Unit:unit,Available:el('available').checked,Refrigerated:el('refrigerated').checked,RequiresPreorder:el('preorder').checked,PreparationHours:el('hours').value===''?null:Number(el('hours').value),Subcategory:el('section').value.trim(),Description:el('desc').value.trim(),EstimatedPackageKg:unit===2?weight:null,ProduceTab:Number(el('tab').value)};
    if(el('nophoto')?.checked)next.Photo=null; // v0.17.100: حذف صورة الصنف
    if(unit!==0){const mx=Number(el('max').value);if(!el('max').value||!(mx>0)){result.textContent='اكتب أقصى وزن للطلب (مثلاً 5 كيلو)';return;}next.MaxKg=mx;}
    let photo='';try{photo=await marketPickImage(el('photo').files?.[0]);}catch(e){result.textContent='الصورة ما انقرت، جرّب صورة ثانية';return;}
    if(photo)next.ImgHash=await sha(photo);
    btn.disabled=true;
    try{const sent=await admSend([{a:'market-item',c:id,v:JSON.stringify(next),n:'تعديل صنف السوق'}],photo?{img:photo}:{});result.textContent=sent?'انبعت للمحل، بانتظار التطبيق':'تعذر الإرسال';if(sent){marketPendingItems.set(id,next);result.textContent='انبعت للمحل ✓ بيتطبق بالخلفية، كمّل شغلك';setTimeout(()=>{if(el('back'))marketAdminItems(snapshot)},1200)}else btn.disabled=false;}catch(e){marketAdminError(e);result.textContent='تعذر الإرسال';btn.disabled=false;}
  };
}

const marketPendingItems=new Map();
function marketItemRows(snapshot){const rows=new Map(snapshot.items.map(x=>[x.Id,x]));for(const [id,x] of marketPendingItems)rows.set(id,x);return [...rows.values()];}
function marketItemReceipt(id,code){marketPendingItems.delete(id);return code==='saved'?'انحفظ ✓':code==='audit-failed'?'انحفظ ✓ والسجل فشل ⚠':code==='price-conflict'?'غيّر السعر من أسعار اليوم':'تعذر تطبيق التعديل';}

const marketPendingControls=new Map();
function marketControlReceipt(id,code){
  marketPendingControls.delete(String(id));
  return code==='saved'?'انحفظ ✓':code==='audit-failed'?'انحفظ ✓ والسجل فشل ⚠':'تعذر تطبيق التعديل';
}
function marketAdminControls(snapshot){
  const labels=['المخابز','الخضار والفواكه','المطاعم','اللحوم','الدواجن','الطلبات الخاصة'];
  const controls=snapshot.serviceControls;
  modal(head('تشغيل الخدمات وصلاحية الأسعار')+'<button class="btn ghost" id="mc-chilled">صلاحية المبرّد</button>'+ (snapshot.refrigeratedMinimumDays==null&&snapshot.items?.some(i=>i.Refrigerated===true)?'<p>الجاهزية: حدد أقل أيام صلاحية</p>':'')+(Array.isArray(controls)&&controls.length===6?controls.map((saved,i)=>{
    const pending=marketPendingControls.get(String(saved.Service)),c=pending||saved;
    const validity=c.Service===5?'حسب الطلب':(['يوم','أسبوع','شهر','بدون انتهاء'][c.Validity]||'غير معروف');
    return '<p>'+esc(labels[c.Service]||'خدمة')+' — '+(c.Enabled?'مفعّلة':'مطفية')+' — الصلاحية: '+esc(validity)+' — التذكير: '+(c.Service===5||!c.ReviewDays?'بدون':esc(String(c.ReviewDays))+' يوم')+(pending?' — ⏳ بانتظار التطبيق':' <button class="btn ghost" id="mc-'+i+'">تعديل</button>')+'</p>';
  }).join(''):'<p>حدّث بيانات إعدادات الخدمات</p>')+'<button class="btn ghost" id="mc-back">رجوع</button>');
  document.getElementById('mc-chilled').onclick=()=>marketAdminChilled(snapshot);
  document.getElementById('mc-back').onclick=()=>marketAdminOpen(snapshot);
  if(Array.isArray(controls)&&controls.length===6)controls.forEach((c,i)=>{const b=document.getElementById('mc-'+i);if(b)b.onclick=()=>marketAdminControlEdit(snapshot,c,labels[c.Service]);});
}
// v0.17.98 (أبو كرم 3/12 «اعمل منيو لخدمات… اسعار تجريبية»): خضرجي ومخبز ومطعم وملحمة ودواجن تجريبيين بأصنافهم، بكبسة.
function marketAdminDemo(snapshot){
  modal(head('🧪 منيو تجريبي')+'<div dir="rtl"><p>بيضيف 5 محلات تجريبية (خضرجي، مخبز، مطعم، ملحمة، دواجن) و53 صنف: خضار وفواكه وورقيات وخبز ومعجنات وشاورما وحمص ولحمة ودجاج، بأسعار شرا تقريبية.</p>'+
    '<p class="fine">الأسعار بتعدّلها من «أسعار اليوم»، والأسماء والصور من «الأصناف والمنيو». الخدمة بتضل مطفية لحد ما تشغّلها من «تشغيل الخدمات».</p>'+
    '<button class="btn" id="md-add">🧪 ضيف المنيو التجريبي</button><button class="btn ghost" id="md-del">🗑 شيل التجريبي (بيوقّف محلاته)</button>'+
    '<p class="fine">📚 أو المنيوهات الجاهزة (من مرجع محلات المنطقة، بأسماءنا وبأسعارهم وصورهم): خضار وفواكه، مخبوزات، مطعم شاورما وسناك، مشاوي، لحوم، دواجن. بتوقّف التجريبي، واللي ضفته قبل ما بينلمس.</p><button class="btn" id="md-ref">📚 ضيف المنيوهات الجاهزة</button>'+
    '<p role="status" id="md-result"></p><button class="btn ghost" id="md-back">رجوع</button></div>');
  document.getElementById('md-back').onclick=()=>marketAdminOpen(snapshot);
  const go=async(v,btn)=>{if(!await admOk(ADM)){ADM='';store.set('jb-adm','');admin();return;}
    if(v==='0'&&!confirm('توقف المحلات التجريبية؟ أصنافها بتختفي من الموقع.'))return;
    btn.disabled=true;const r=document.getElementById('md-result');
    try{const sent=await admSend([{a:'market-demo',c:'',v,n:v==='1'?'منيو تجريبي':'شيل التجريبي'}]);r.textContent=sent?'انبعت للمحل. خلال دقيقة لدقيقتين بيظهر بـ«الأصناف والمنيو».':'تعذر الإرسال';if(!sent)btn.disabled=false;}
    catch(e){marketAdminError(e);r.textContent='تعذر الإرسال';btn.disabled=false;}};
  document.getElementById('md-add').onclick=e=>go('1',e.currentTarget);
  document.getElementById('md-del').onclick=e=>go('0',e.currentTarget);
  document.getElementById('md-ref').onclick=async e=>{const btn=e.currentTarget;if(!await admOk(ADM)){ADM='';store.set('jb-adm','');admin();return;}
    if(!confirm('تضيف المنيوهات الجاهزة؟ المنيو التجريبي بيتوقّف.'))return;btn.disabled=true;const r=document.getElementById('md-result');
    try{const sent=await admSend([{a:'market-ref',c:'',v:'1',n:'منيوهات جاهزة'}]);r.textContent=sent?'انبعت للمحل. الأصناف بتظهر خلال دقيقتين، والصور بتنزل بعدها بالخلفية.':'تعذر الإرسال';if(!sent)btn.disabled=false;}
    catch(err){marketAdminError(err);r.textContent='تعذر الإرسال';btn.disabled=false;}};
}
function marketAdminControlEdit(snapshot,c,label){
  if(marketPendingControls.has(String(c.Service)))return;
  const special=c.Service===5;
  modal(head(esc(label||'الخدمة'))+'<label><input type="checkbox" id="mc-enabled">تشغيل الخدمة</label>'+(special?'<p>التسعير: حسب الطلب</p>':'<label>صلاحية السعر<select id="mc-validity"><option value="0">يوم</option><option value="1">أسبوع</option><option value="2">شهر</option><option value="3">بدون انتهاء</option></select></label><label>التذكير بعد (أيام، صفر بدون تذكير)<input type="number" min="0" max="3650" step="1" id="mc-review"></label>')+'<p>الخدمة المطفية لا تظهر للزبائن. الأصناف بدون سعر صالح لا تظهر حتى لو كانت الخدمة مفعّلة.</p><button class="btn" id="mc-save">إرسال التعديل للمحل</button><p role="status" id="mc-result"></p><button class="btn ghost" id="mc-back">رجوع</button>');
  const el=k=>document.getElementById('mc-'+k);
  el('enabled').checked=c.Enabled===true;if(!special){el('validity').value=String(c.Validity);el('review').value=String(c.ReviewDays);}
  el('back').onclick=()=>marketAdminControls(snapshot);
  el('save').onclick=async()=>{
    if(!await admOk(ADM)){ADM='';store.set('jb-adm','');admin();return;}
    if(!special&&(!el('review').value||!el('review').checkValidity()||el('validity').selectedIndex<0)){el('result').textContent='راجع الصلاحية ومدة التذكير';return;}
    const next={Service:c.Service,Enabled:el('enabled').checked,Validity:special?3:Number(el('validity').value),ReviewDays:special?0:Number(el('review').value)};
    const btn=el('save'),result=el('result');btn.disabled=true;
    try{const sent=await admSend([{a:'market-service-control',c:String(c.Service),v:JSON.stringify(next),n:'إعداد تشغيل خدمة السوق'}]);result.textContent=sent?'انبعت للمحل، بانتظار التطبيق':'تعذر الإرسال';if(sent)marketPendingControls.set(String(c.Service),next);else btn.disabled=false;}catch(e){marketAdminError(e);result.textContent='تعذر الإرسال';btn.disabled=false;}
  };
}

let marketChilledPending=false;
function marketChilledReceipt(code){marketChilledPending=false;return code==='saved'?'انحفظ ✓':code==='audit-failed'?'انحفظ ✓ والسجل فشل ⚠':'تعذر تطبيق التعديل';}
function marketAdminChilled(snapshot){
  modal(head('صلاحية المبرّد')+'<label>أقل أيام صلاحية عند التسليم<input type="number" min="0" max="2147483647" step="1" id="ch-min"></label><p>بدون حد محدد، الأصناف المبرّدة مخفية فقط. باقي الأصناف والخدمات لا تتأثر.</p><button class="btn" id="ch-save">إرسال التعديل للمحل</button><p role="status" id="ch-result"></p><button class="btn ghost" id="ch-back">رجوع</button>');
  const el=k=>document.getElementById('ch-'+k);
  el('min').value=snapshot.refrigeratedMinimumDays??'';
  el('save').disabled=marketChilledPending;
  if(marketChilledPending)el('result').textContent='⏳ بانتظار التطبيق';
  el('back').onclick=()=>marketAdminControls(snapshot);
  el('save').onclick=async()=>{
    if(!await admOk(ADM)){ADM='';store.set('jb-adm','');admin();return;}
    if(!el('min').checkValidity()){el('result').textContent='أدخل عدد أيام صحيح غير سالب';return;}
    const minimum=el('min').value===''?null:Number(el('min').value);
    const btn=el('save'),result=el('result');btn.disabled=true;
    try{const sent=await admSend([{a:'market-refrigerated-minimum',c:'minimum',v:JSON.stringify(minimum),n:'أقل أيام صلاحية المبرّد'}]);marketChilledPending=!!sent;result.textContent=sent?'⏳ بانتظار التطبيق':'تعذر الإرسال';if(!sent)btn.disabled=false;}catch(e){marketAdminError(e);result.textContent='تعذر الإرسال';btn.disabled=false;}
  };
}

function marketAdminReadiness(snapshot){
  const labels=['المخابز','الخضار والفواكه','المطاعم','اللحوم','الدواجن','الطلبات الخاصة'];
  const rows=snapshot.readiness;
  modal(head('قائمة الجاهزية')+'<p>التنبيهات لا تمنع تشغيل الخدمة. الأصناف غير المستوفية لشروط العرض تبقى مخفية.</p>'+
    (Array.isArray(rows)&&rows.length===6?rows.map(r=>'<h3>'+esc(labels[r.Service]||'خدمة')+' — '+(r.Enabled?'مفعّلة':'مطفية')+'</h3>'+
      (r.Service===5?'<p>التسعير حسب الطلب</p>':'<p>أصناف المنيو: '+esc(String(r.MenuCount))+' · أسعار صالحة: '+esc(String(r.CurrentPriceCount))+' · ناقص سعر: '+esc(String(r.MissingPriceCount))+' · مصادر متاحة: '+esc(String(r.AvailableSourceCount))+'</p>')+
      '<p>الرسوم: '+(r.FeeConfigured===true?'محددة':r.FeeConfigured===false?'غير محددة':'غير مؤكدة')+'</p>'+
      (Array.isArray(r.Warnings)&&r.Warnings.length?r.Warnings.map(w=>'<p>⚠ '+esc(String(w))+'</p>').join(''):'<p>لا توجد تنبيهات في الفحص</p>')).join(''):'<p>بيانات الجاهزية غير متاحة. حدّث بيانات السوق.</p>')+
    '<button class="btn ghost" id="ready-controls">إعدادات الخدمات</button><button class="btn ghost" id="ready-back">رجوع</button>');
  document.getElementById('ready-controls').onclick=()=>marketAdminControls(snapshot);
  document.getElementById('ready-back').onclick=()=>marketAdminOpen(snapshot);
}

/* Local preview mirrors DailyPriceParser; host must recompute before committing. */
function marketPricePreview(input,items,unit){
  const normalize=s=>s.trim().split(' ').filter(Boolean).map(w=>w.startsWith('ال')&&w.length>2?w.slice(2):w).join(' ').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي');
  const digits=s=>s.replace(/[٠-٩۰-۹٫]/g,c=>c==='٫'?'.':String(c.charCodeAt(0)-(c.charCodeAt(0)>=1776?1776:1632))).replace(/[\u064B-\u065F]/g,'');
  const rows=input.split(/[،,\n;؛]/).map(x=>x.trim()).filter(Boolean).map(raw=>{
    const m=digits(raw).match(/^(.+?)[\s:]+(?:ب\s*)?([0-9]+(?:\.[0-9]{1,3})?)\s*(قرش(?:ا)?|قروش|دينار(?:ا)?|دنانير|ليرة)?$/);
    if(!m)return {raw,error:'صيغة غير صالحة'};
    const matches=items.filter(i=>normalize(i.Name)===normalize(m[1]));
    if(matches.length!==1)return {raw,error:matches.length?'أكثر من صنف مطابق':'صنف غير مطابق'};
    const item=matches[0],number=Number(m[2]),explicit=m[3]||'',qirsh=/^(قرش|قرشا|قروش)$/.test(explicit)||(!explicit&&!m[2].includes('.')&&unit===0);
    const price=qirsh?number/100:number,old=Number(item.PurchasePrice);
    if(!Number.isFinite(price)||!Number.isSafeInteger(Math.round(price*1000))||Math.abs(price*1000-Math.round(price*1000))>0.000001||!Number.isFinite(old))return {raw,error:'دقة السعر غير صالحة'};
    const unusual=price<old/2||price>old*2;
    let alternative=unusual&&!explicit&&!m[2].includes('.')?(qirsh?number:number/100):null;
    if(alternative!==null&&Math.abs(alternative*1000-Math.round(alternative*1000))>0.000001)alternative=null;
    return {raw,id:item.Id,name:item.Name,old,price,unusual,alternative};
  });
  for(const row of rows)if(row.id&&rows.filter(x=>x.id===row.id).length>1)row.error='الصنف مكرر في الإدخال';
  return rows;
}
let marketPricesPending=false;
function marketPricesReceipt(code){marketPricesPending=false;return code==='saved'?'انحفظ ✓':code==='audit-failed'?'انحفظ ✓ والسجل فشل ⚠':'تعذر التطبيق، حدّث البيانات وراجع الأسعار';}
function marketAdminPrices(snapshot,draft='',unit=0){
  if(!Array.isArray(snapshot.items)){modal(head('أسعار اليوم')+'<p>حدّث بيانات السوق أولاً</p><button class="btn ghost" id="dp-back">رجوع</button>');document.getElementById('dp-back').onclick=()=>marketAdminOpen(snapshot);return;}
  modal(head('أسعار اليوم')+'<button class="btn ghost" id="dp-options">أسعار الخيارات ورسوم التجهيز</button><label>وحدة الأرقام الصحيحة<select id="dp-unit"><option value="0">قرش</option><option value="1">دينار</option></select></label><label>اكتب الأسعار أو استخدم ميكروفون لوحة المفاتيح<textarea id="dp-input" rows="6" placeholder="بندورة 70&#10;خيار 1.20"></textarea></label><p>الأرقام العشرية بالدينار ما لم تكتب الوحدة صراحة.</p><button class="btn" id="dp-preview">معاينة الأسعار</button><p role="status" id="dp-status"></p><button class="btn ghost" id="dp-back">رجوع</button>');
  const el=k=>document.getElementById('dp-'+k);
  el('options').onclick=()=>marketOptionItems(snapshot,true);
  el('input').value=draft;el('unit').value=String(unit);
  el('back').onclick=()=>marketAdminOpen(snapshot);
  el('preview').disabled=marketPricesPending;
  if(marketPricesPending)el('status').textContent='⏳ بانتظار تطبيق الدفعة السابقة';
  el('preview').onclick=()=>marketAdminPriceConfirm(snapshot,el('input').value,Number(el('unit').value));
}
function marketAdminPriceConfirm(snapshot,input,unit){
  const rows=marketPricePreview(input,snapshot.items,unit),fmt=n=>Number(n).toFixed(3)+' د.أ';
  const blocked=!rows.length||rows.some(r=>r.error);
  modal(head('معاينة أسعار اليوم')+(rows.length?rows.map((r,i)=>'<p>'+esc(r.raw)+(r.error?' — ⚠ '+esc(r.error):' — '+esc(r.name)+'<br>السابق: '+fmt(r.old)+' · الجديد: '+fmt(r.price)+(r.unusual?'<br>⚠ فرق كبير بالسعر<label>أكد السعر<select id="dp-choice-'+i+'"><option value="">اختار السعر</option><option value="'+r.price+'">'+fmt(r.price)+'</option>'+(r.alternative!==null&&r.alternative!==r.price?'<option value="'+r.alternative+'">'+fmt(r.alternative)+'</option>':'')+'</select></label>':''))+'</p>').join(''):'<p>أدخل أسعارًا أولاً</p>')+'<button class="btn" id="dp-confirm">تأكيد وإرسال الدفعة</button><p role="status" id="dp-status"></p><button class="btn ghost" id="dp-edit">تعديل الإدخال</button>');
  const el=k=>document.getElementById('dp-'+k);
  el('edit').onclick=()=>marketAdminPrices(snapshot,input,unit);
  el('confirm').disabled=blocked||marketPricesPending;
  el('confirm').onclick=async()=>{
    if(!await admOk(ADM)){ADM='';store.set('jb-adm','');admin();return;}
    if(blocked||marketPricesPending)return;
    const choices=Object.create(null),expectedOldPrices=Object.create(null);
    for(let i=0;i<rows.length;i++){
      const r=rows[i];expectedOldPrices[r.id]=r.old;
      if(r.unusual){const v=el('choice-'+i).value;if(v===''){el('status').textContent='أكد كل الأسعار غير المعتادة';return;}choices[r.id]=Number(v);}
    }
    const btn=el('confirm'),status=el('status');btn.disabled=true;marketPricesPending=true;
    try{const sent=await admSend([{a:'market-daily-prices',c:'',v:JSON.stringify({input,unit,approved:true,choices,expectedOldPrices}),n:'أسعار اليوم'}]);marketPricesPending=!!sent;status.textContent=sent?'انبعت للمحل، بانتظار التطبيق':'تعذر الإرسال';if(!sent)btn.disabled=false;}catch(e){marketPricesPending=false;marketAdminError(e);status.textContent='تعذر الإرسال';btn.disabled=false;}
  };
}

// Store only pending item IDs, never private prices or admin credentials.
const marketOptionPendingKey='jb-market-option-pending-v1';
const marketOptionPending=new Map();
try{const ids=JSON.parse(localStorage.getItem(marketOptionPendingKey)||'[]');if(Array.isArray(ids))for(const row of ids){if(typeof row==='string')marketOptionPending.set(row,{at:0,expected:null});else if(Array.isArray(row)&&typeof row[0]==='string'&&Number.isFinite(row[1]?.at))marketOptionPending.set(row[0],row[1]);}}catch(e){marketAdminError(e);}
function marketPersistOptionPending(){
  try{localStorage.setItem(marketOptionPendingKey,JSON.stringify([...marketOptionPending.entries()]));return true;}catch(e){marketAdminError(e);return false;}
}
function marketOptionReceipt(id,code){
  marketOptionPending.delete(id);marketPersistOptionPending();
  return code==='saved'?'انحفظ ✓':code==='audit-failed'?'انحفظ ✓ والسجل فشل ⚠':'تعذر التطبيق، حدّث البيانات';
}
// Fingerprint only; do not persist private option names or fees.
async function marketOptionFingerprint(groups){
  const normalized=groups.map(g=>[g.Id,g.Name,g.Options.map(o=>[o.Id,o.Name,o.Fee,o.FeeQuotedAt??null])]);
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(normalized)));
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
async function marketReconcileOptions(snapshot){
  for(const [id,pending] of marketOptionPending){
    const groups=snapshot.itemOptions?.[id];
    if(pending.expected&&Array.isArray(groups)&&await marketOptionFingerprint(groups)!==pending.expected&&marketOptionPending.get(id)===pending){marketOptionPending.delete(id);marketPersistOptionPending();}
  }
}
function marketOptionWait(snapshot,item,prices){
  const pending=marketOptionPending.get(item.Id);
  const expired=pending&&Date.now()-pending.at>=900000;
  modal(head(esc(item.Name))+'<p role="status">'+(expired?'ما وصل رد من المحل — حدّث البيانات':'⏳ بانتظار التطبيق')+'</p>'+(expired?'<button class="btn ghost" id="mo-unlock">فك الانتظار</button>':'')+'<button class="btn ghost" id="mo-back">رجوع</button>');
  document.getElementById('mo-back').onclick=()=>marketOptionItems(snapshot,prices);
  const b=document.getElementById('mo-unlock');if(b)b.onclick=()=>{if(confirm('فك الانتظار لا يعني نجاح الحفظ أو فشله. حدّث البيانات قبل إعادة الإرسال.')){marketOptionPending.delete(item.Id);marketPersistOptionPending();marketAdminOpen(snapshot);}};
}
async function marketOptionItems(snapshot,prices){
  try{await marketReconcileOptions(snapshot);}catch(e){marketAdminError(e);}
  // v0.17.100 (أبو كرم 4/12): الخيارات بس للمطاعم واللحوم والدواجن (أو صنف إله خيارات أصلًا)، مش للخضار والخبز.
  const hasOpt=it=>(snapshot.itemOptions?.[it.Id]||[]).length>0;
  const rows=(Array.isArray(snapshot.items)?snapshot.items:[]).filter(it=>[2,3,4].includes(+it.Category)||hasOpt(it));
  modal(head(prices?'أسعار الخيارات':'خيارات الزبون')+'<p class="fine">أسئلة بيختار منها الزبون وهو بيطلب، مثل الدجاج: الحجم، التقطيع، الجلد، التسحيب.</p>'+(snapshot.itemOptions&&Array.isArray(snapshot.items)?rows.map((item,i)=>'<p>'+esc(item.Name)+' '+'<button class="btn ghost" id="mo-item-'+i+'">'+(marketOptionPending.has(item.Id)?(Date.now()-marketOptionPending.get(item.Id).at>=900000?'ما وصل رد من المحل — حدّث البيانات':'⏳ بانتظار التطبيق'):marketPendingItems.has(item.Id)?'⏳ بانتظار التطبيق':(hasOpt(item)?'✏ عدّل الخيارات':'➕ ضيف خيارات'))+'</button>'+'</p>').join(''):'<p>حدّث بيانات الخيارات أولاً</p>')+'<button class="btn ghost" id="mo-back">رجوع</button>');
  document.getElementById('mo-back').onclick=()=>prices?marketAdminPrices(snapshot):marketAdminOpen(snapshot);
  rows.forEach((item,i)=>{const b=document.getElementById('mo-item-'+i);if(b)b.onclick=()=>marketOptionEdit(snapshot,item,prices);});
}
function marketPreorderItems(snapshot){
  const rows=Array.isArray(snapshot.items)?snapshot.items:[];
  modal(head('الطلب المسبق')+rows.map((item,i)=>'<p>'+esc(item.Name)+' — '+(item.RequiresPreorder?(item.PreparationHours>0?esc(String(item.PreparationHours))+' ساعة':'⚠ حدد مدة التجهيز'):'بدون طلب مسبق')+' '+(marketPendingItems.has(item.Id)||marketOptionPending.has(item.Id)?'⏳ بانتظار التطبيق':'<button class="btn ghost" id="mp-item-'+i+'">تعديل</button>')+'</p>').join('')+'<button class="btn ghost" id="mp-back">رجوع</button>');
  document.getElementById('mp-back').onclick=()=>marketAdminOpen(snapshot);
  rows.forEach((item,i)=>{const b=document.getElementById('mp-item-'+i);if(b)b.onclick=()=>marketAdminItemEdit(snapshot,item);});
}
function marketOptionEdit(snapshot,item,prices,draft,priceDraft=[]){
  if(marketOptionPending.has(item.Id)||marketPendingItems.has(item.Id)){marketOptionWait(snapshot,item,prices);return;}
  const saved=snapshot.itemOptions?.[item.Id];
  if(!Array.isArray(saved)){modal(head('الخيارات')+'<p>بيانات الصنف غير متاحة، حدّث الموقع.</p><button class="btn ghost" id="mo-back">رجوع</button>');document.getElementById('mo-back').onclick=()=>marketOptionItems(snapshot,prices);return;}
  const groups=draft||JSON.parse(JSON.stringify(saved));
  const flat=groups.flatMap((g,gi)=>g.Options.map((o,oi)=>({g,o,gi,oi})));
  const fmt=v=>v==null?'':esc(String(v));
  modal(head(esc(item.Name))+(prices?flat.map(({g,o},i)=>'<h3>'+esc(g.Name)+' / '+esc(o.Name)+'</h3><label><input type="checkbox" id="mo-use-'+i+'">تحديث هذا الخيار</label>'+'<label>رسوم الخدمة لكل حبة (د.أ)<input type="number" min="0" step="0.001" id="mo-fee-'+i+'" value="'+fmt(o.Fee)+'"></label>').join(''):groups.map((g,i)=>'<label>اسم المجموعة<input id="mo-group-'+i+'" value="'+fmt(g.Name)+'"></label>'+g.Options.map((o,j)=>'<label>اسم الخيار<input id="mo-name-'+i+'-'+j+'" value="'+fmt(o.Name)+'"></label><p>رسوم الخدمة بتنحط من شاشة أسعار اليوم</p><button class="btn ghost" id="mo-up-'+i+'-'+j+'">↑</button><button class="btn ghost" id="mo-down-'+i+'-'+j+'">↓</button><button class="btn ghost" id="mo-delete-'+i+'-'+j+'">حذف الخيار</button>').join('')+'<button class="btn ghost" id="mo-add-'+i+'">إضافة خيار</button><button class="btn ghost" id="mo-group-up-'+i+'">↑ المجموعة</button><button class="btn ghost" id="mo-group-down-'+i+'">↓ المجموعة</button><button class="btn ghost" id="mo-group-delete-'+i+'">حذف المجموعة</button>').join('')+'<button class="btn ghost" id="mo-add-group">إضافة مجموعة</button>'+(!groups.length&&item.Unit===1?'<button class="btn ghost" id="mo-chicken">مجموعات الدجاج الأربع</button>':''))+'<button class="btn" id="mo-preview">معاينة</button><p role="status" id="mo-status"></p><button class="btn ghost" id="mo-back">رجوع</button>');
  const el=k=>document.getElementById('mo-'+k);
  el('back').onclick=()=>marketOptionItems(snapshot,prices);
  const readNames=()=>groups.forEach((g,i)=>{g.Name=el('group-'+i).value.trim();g.Options.forEach((o,j)=>o.Name=el('name-'+i+'-'+j).value.trim());});
  const fresh=name=>({Id:crypto.randomUUID(),Name:name,Fee:0,FeeQuotedAt:null});
  if(prices)flat.forEach(({g,o},i)=>{const d=priceDraft.find(e=>e.GroupId===g.Id&&e.OptionId===o.Id);if(d){el('use-'+i).checked=d.checked;el('fee-'+i).value=d.value;}});
  if(!prices){
    const move=(rows,i,j)=>{if(j>=0&&j<rows.length)[rows[i],rows[j]]=[rows[j],rows[i]];};
    const redraw=()=>marketOptionEdit(snapshot,item,false,groups);
    groups.forEach((g,i)=>{
      el('group-up-'+i).disabled=i===0;el('group-down-'+i).disabled=i===groups.length-1;
      el('group-up-'+i).onclick=()=>{readNames();move(groups,i,i-1);redraw();};
      el('group-down-'+i).onclick=()=>{readNames();move(groups,i,i+1);redraw();};
      el('group-delete-'+i).onclick=()=>{readNames();if(confirm('حذف المجموعة '+g.Name+'؟')){groups.splice(i,1);redraw();}};
      g.Options.forEach((o,j)=>{el('up-'+i+'-'+j).disabled=j===0;el('down-'+i+'-'+j).disabled=j===g.Options.length-1;el('delete-'+i+'-'+j).disabled=g.Options.length===1;
        el('up-'+i+'-'+j).onclick=()=>{readNames();move(g.Options,j,j-1);redraw();};
        el('down-'+i+'-'+j).onclick=()=>{readNames();move(g.Options,j,j+1);redraw();};
        el('delete-'+i+'-'+j).onclick=()=>{readNames();if(confirm('حذف الخيار '+o.Name+'؟')){g.Options.splice(j,1);redraw();}};
      });
    });
    groups.forEach((g,i)=>el('add-'+i).onclick=()=>{readNames();g.Options.push(fresh(''));marketOptionEdit(snapshot,item,false,groups);});
    el('add-group').onclick=()=>{readNames();groups.push({Id:crypto.randomUUID(),Name:'',Options:[fresh('')]});marketOptionEdit(snapshot,item,false,groups);};
    if(el('chicken'))el('chicken').onclick=()=>marketOptionEdit(snapshot,item,false,[['size','الحجم',[['small','صغير'],['medium','وسط'],['large','كبير']]],['cut','التقطيع',[['whole','كامل'],['four','4 قطع'],['eight','8 قطع']]],['skin','الجلد',[['on','بجلد'],['off','بدون جلد']]],['bone','التسحيب',[['boneless','مسحّب'],['bone-in','مش مسحّب']]]].map(([Id,Name,opts])=>({Id,Name,Options:opts.map(([id,name])=>({...fresh(name),Id:id}))})));
  }
  el('preview').onclick=()=>{
    let payload,summary;
    const nextPriceDraft=prices?flat.map(({g,o},i)=>({GroupId:g.Id,OptionId:o.Id,checked:el('use-'+i).checked,value:el('fee-'+i).value})):[];
    if(prices){
      const edits=[];
      for(let i=0;i<flat.length;i++){
        if(!el('use-'+i).checked)continue;
        const {g,o}=flat[i],fee=el('fee-'+i);
        const valid=x=>!x.validity.badInput&&x.checkValidity()&&(x.value===''||/^\d+(?:\.\d{1,3})?$/.test(x.value)&&Number.isSafeInteger(Math.round(Number(x.value)*1000)));
        if(!valid(fee)||fee.value===''){el('status').textContent='راجع رسوم الخدمة (3 خانات عشرية كحد أقصى)';return;}
        edits.push({GroupId:g.Id,OptionId:o.Id,Fee:Number(fee.value)});
      }
      if(!edits.length){el('status').textContent='اختار خيارًا للتحديث';return;}
      payload={expected:saved,edits,approved:true};
      summary=edits.map(e=>{const {g,o}=flat.find(x=>x.g.Id===e.GroupId&&x.o.Id===e.OptionId);return g.Name+' / '+o.Name+' — رسوم الخدمة: '+o.Fee+' ← '+e.Fee+' د.أ للحبة';});
    }else{
      readNames();if(groups.some(g=>!g.Name||!g.Options.length||g.Options.some(o=>!o.Name))){el('status').textContent='أكمل أسماء المجموعات والخيارات';return;}
      payload={expected:saved,groups};summary=['قبل: '+(saved.map(g=>g.Name+': '+g.Options.map(o=>o.Name).join('، ')).join(' | ')||'بدون مجموعات'),'بعد: '+(groups.map(g=>g.Name+': '+g.Options.map(o=>o.Name).join('، ')).join(' | ')||'بدون مجموعات')];
    }
    modal(head('تأكيد التعديل')+summary.map(x=>'<p>'+esc(x)+'</p>').join('')+'<button class="btn" id="mo-send">تأكيد وإرسال</button><p role="status" id="mo-status"></p><button class="btn ghost" id="mo-back">رجوع</button>');
    el('back').onclick=()=>marketOptionEdit(snapshot,item,prices,groups,nextPriceDraft);
    el('send').onclick=async()=>{
      if(marketOptionPending.has(item.Id))return;
      const btn=el('send'),status=el('status');btn.disabled=true;marketOptionPending.set(item.Id,{at:Date.now(),expected:null});
      try{if(!await admOk(ADM)){marketOptionPending.delete(item.Id);ADM='';store.set('jb-adm','');admin();return;}
        marketOptionPending.set(item.Id,{at:Date.now(),expected:await marketOptionFingerprint(saved)});
        const sent=await admSend([{a:prices?'market-option-prices':'market-item-options',c:item.Id,v:JSON.stringify(payload),n:prices?'أسعار الخيارات':'مجموعات الخيارات'}]);
        status.textContent=sent?'⏳ بانتظار التطبيق':'تعذر الإرسال';if(sent){if(!marketPersistOptionPending())status.textContent+=' — تعذر حفظ حالة الانتظار بعد تحديث الصفحة';}else{marketOptionPending.delete(item.Id);btn.disabled=false;}
      }catch(e){marketOptionPending.delete(item.Id);marketAdminError(e);status.textContent='تعذر الإرسال';btn.disabled=false;}
    };
  };
}

/* Host supplies procurementSettings only in the verified encrypted owner snapshot.
   This form edits settings only; rollout activation belongs to the native owner screen. */
let marketProcurementPending=null, marketProcurementNotice='', marketProcurementRefreshAfter=null, marketProcurementOwnerKey=null;
function marketProcurementValues(settings, enforceLimits=true) {
  if (!settings || !Number.isInteger(settings.SubstituteMinutes) || settings.SubstituteMinutes<1 ||
      settings.SubstituteMinutes>2147483647 || ![0,1].includes(settings.LimitKind) ||
      !Number.isFinite(settings.MaximumIncrease) || settings.MaximumIncrease<0) return null;
  if(enforceLimits&&(settings.SubstituteMinutes>60||(settings.LimitKind===1&&settings.MaximumIncrease>100)))return null;
  const thousandths=Math.round(settings.MaximumIncrease*1000);
  if(!Number.isSafeInteger(thousandths)||thousandths/1000!==settings.MaximumIncrease)return null;
  return {SubstituteMinutes:settings.SubstituteMinutes,LimitKind:settings.LimitKind,MaximumIncrease:settings.MaximumIncrease};
}
function marketProcurementSame(a,b) {
  return a===b || (a&&b&&a.SubstituteMinutes===b.SubstituteMinutes&&a.LimitKind===b.LimitKind&&a.MaximumIncrease===b.MaximumIncrease);
}
function marketProcurementReceipt(id,code) {
  if (marketProcurementPending?.id!==id) return;
  const {snapshot}=marketProcurementPending;
  marketProcurementPending=null;
  const messages={'saved':'انحفظت الإعدادات ✓','audit-failed':'انحفظت الإعدادات، لكن تعذّر تسجيل التعديل ⚠','duplicate':'التعديل سبق معالجته. حدّث البيانات للتأكد من القيم المحفوظة.','stale':'الإعدادات تغيّرت من مكان ثاني. حدّث البيانات قبل إعادة المحاولة.'};
  marketProcurementNotice=Object.hasOwn(messages,code)?messages[code]:'ما انحفظ التعديل. حدّث البيانات قبل إعادة المحاولة.';
  marketProcurementRefreshAfter=snapshot;
  const result=document.getElementById('market-proc-result');
  if(result?.dataset.requestId===id) result.textContent=marketProcurementNotice+' حدّث البيانات قبل أي تعديل جديد.';
}
async function marketAdminProcurement(snapshot) {
  if(!await admOk(ADM)){ADM='';store.set('jb-adm','');admin();return;}
  const ownerKey=ADM;
  if(marketProcurementOwnerKey!==ownerKey){
    marketProcurementPending=null;marketProcurementNotice='';marketProcurementRefreshAfter=null;marketProcurementOwnerKey=ownerKey;
  }
  const render=body=>{
    modal(head('إعدادات البديل والتوريد')+'<div dir="rtl">'+body+'<button class="btn ghost" type="button" id="market-proc-back">رجوع لخدمات السوق</button></div>');
    document.getElementById('market-proc-back').onclick=()=>marketAdminOpen(snapshot);
  };
  const raw=snapshot?.procurementSettings, current=marketProcurementValues(raw,false);
  if(raw!==null&&!current){render('<p role="status">بيانات إعدادات التوريد مش متاحة. حدّث بيانات المحل.</p>');return;}
  if(marketProcurementPending&&marketProcurementSame(current,marketProcurementPending.next)){
    marketProcurementNotice='القيم الجديدة ظاهرة ببيانات المحل.';marketProcurementPending=null;
  }
  if(marketProcurementPending&&snapshot!==marketProcurementPending.snapshot&&Date.now()-marketProcurementPending.sentAt>=15*60*1000){
    marketProcurementPending=null;marketProcurementNotice='ما وصل تأكيد للتعديل السابق؛ راجع القيم المحفوظة قبل إعادة الإرسال.';
  }
  if(marketProcurementRefreshAfter&&snapshot!==marketProcurementRefreshAfter)marketProcurementRefreshAfter=null;
  const locked=Boolean(marketProcurementPending||marketProcurementRefreshAfter);
  render('<p>مدة انتظار موافقة الزبون وحد الزيادة اللي بعده السائق بيرجع للمحل.</p>'+
    '<form id="market-proc-form"><fieldset id="market-proc-fields"'+(locked?' disabled':'')+'>'+
    '<label for="market-proc-minutes">مدة انتظار موافقة الزبون (1–60 دقيقة)</label>'+
    '<input id="market-proc-minutes" type="number" min="1" max="60" step="1" inputmode="numeric" required>'+
    '<label for="market-proc-kind">طريقة حساب أقصى زيادة بسعر الشراء</label>'+
    '<select id="market-proc-kind" required><option value="">اختَر طريقة</option><option value="0">مبلغ بالدينار</option><option value="1">نسبة مئوية</option></select>'+
    '<label id="market-proc-increase-label" for="market-proc-increase">أقصى زيادة بسعر الشراء</label>'+
    '<input id="market-proc-increase" type="number" min="0" step="0.001" inputmode="decimal" required>'+
    '<button class="btn" type="submit">إرسال التعديل للمحل</button></fieldset></form>'+
    '<p role="status" aria-live="polite" id="market-proc-result"></p>');
  const el=key=>document.getElementById('market-proc-'+key), fields=el('fields'), result=el('result');
  if(marketProcurementPending)result.dataset.requestId=marketProcurementPending.id;
  result.textContent=marketProcurementPending?'انبعت للمحل، بانتظار التطبيق':marketProcurementNotice;
  if(marketProcurementRefreshAfter)result.textContent+=' حدّث البيانات قبل تعديل القيم.';
  if(current){
    el('minutes').value=String(current.SubstituteMinutes);el('kind').value=String(current.LimitKind);el('increase').value=current.MaximumIncrease.toFixed(3);
  }
  const updateLimitLabel=()=>{
    const unit=el('kind').value==='0'?' (د.أ)':el('kind').value==='1'?' (%)':'';
    el('increase').max=el('kind').value==='1'?'100':'';
    el('increase-label').textContent='أقصى زيادة بسعر الشراء'+unit;
  };
  el('kind').onchange=updateLimitLabel;updateLimitLabel();
  el('form').onsubmit=async event=>{
    event.preventDefault();
    if(fields.disabled||marketProcurementPending||marketProcurementRefreshAfter||!el('form').reportValidity())return;
    const next=marketProcurementValues({SubstituteMinutes:Number(el('minutes').value),LimitKind:Number(el('kind').value),MaximumIncrease:Number(el('increase').value)});
    if(!next){result.textContent='راجع مدة الانتظار وحد الزيادة.';return;}
    if(marketProcurementSame(current,next)){result.textContent='ما تغيّر إشي.';return;}
    fields.disabled=true;
    let pending;
    try {
      if(!await admOk(ADM)){ADM='';store.set('jb-adm','');admin();return;}
      if(ADM!==ownerKey||marketProcurementPending||marketProcurementRefreshAfter)return;
      const id=crypto.randomUUID();
      pending={id,next,snapshot,sentAt:Date.now()};
      marketProcurementPending=pending; result.dataset.requestId=id;
      const sent=await admSend([{a:'market-procurement-settings',c:id,v:JSON.stringify({expected:current,next}),n:'إعدادات البديل والتوريد'}]);
      if (marketProcurementPending!==pending) return;
      if(sent){result.textContent='انبعت للمحل، بانتظار التطبيق';return;}
      marketProcurementPending=null;result.textContent='تعذّر إرسال التعديل.';
    } catch(e) {
      marketAdminError(e);
      if(pending&&marketProcurementPending===pending)result.textContent='مش معروف إذا وصل التعديل. حدّث بيانات المحل قبل إعادة المحاولة.';
      else if(!pending)result.textContent='تعذّر إرسال التعديل.';
    } finally {fields.disabled=Boolean(marketProcurementPending||marketProcurementRefreshAfter);}
  };
}
