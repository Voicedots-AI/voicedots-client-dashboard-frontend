import {useEffect,useState} from 'react';
export type AcademicContext={department_code:string;academic_year_id:string;batch_id:string;semester_id:string};
export const emptyAcademicContext:AcademicContext={department_code:'',academic_year_id:'',batch_id:'',semester_id:''};
type Option=Record<string,unknown>;
type SemesterLink={batch_id:string;department_code:string};
/** Master Wizard colleges: offer a semester only for the batch (and department) it was created for. */
export function semesterFits(semester:Option,batchId:string,departmentCode:string){
 const links=semester.wizard_links as SemesterLink[]|undefined;
 return !links||links.some(l=>(!batchId||l.batch_id===batchId)&&(!departmentCode||l.department_code===departmentCode));
}
type Call=<T,>(path:string,method?:string,body?:unknown)=>Promise<T>;
export default function ErpAcademicFilters({call,value,onChange,onSetup,section,onSection}:{call:Call;value:AcademicContext;onChange:(value:Partial<AcademicContext>)=>void;onSetup?:()=>void;section?:string;onSection?:(id:string)=>void}){
 const [catalog,setCatalog]=useState<Record<string,Option[]>>({});const [loading,setLoading]=useState(true);const [failed,setFailed]=useState<string[]>([]);const [revision,setRevision]=useState(0);
 useEffect(()=>{let live=true;setLoading(true);const names=['departments','years','batches','sections','semesters'];void Promise.allSettled(names.map(async n=>(await call<{items:Option[]}>(`/api/college/erp/catalog/${n}`)).items)).then(results=>{if(!live)return;const items:Record<string,Option[]>={};const errors:string[]=[];results.forEach((r,i)=>{if(r.status==='fulfilled')items[names[i]]=r.value;else errors.push(names[i]);});setCatalog(items);setFailed(errors);setLoading(false);});return()=>{live=false};},[call,revision]);
 // Same order as the Master Wizard: Batch year → Degree → Department → Semester → Section.
 const str=(v:unknown)=>String(v??'');
 const chosenBatch=(catalog.batches||[]).find(b=>str(b.id)===value.batch_id);
 const [year,setYear]=useState('');
 const batchYear=chosenBatch?str(chosenBatch.label):year;
 const years=[...new Set((catalog.batches||[]).map(b=>str(b.label)))].sort((a,b)=>b.localeCompare(a,undefined,{numeric:true}));
 const degrees=(catalog.batches||[]).filter(b=>str(b.label)===batchYear).sort((a,b)=>str(a.program_code).localeCompare(str(b.program_code)));
 const batchSections=(catalog.sections||[]).filter(s=>str(s.batch_id)===value.batch_id);
 const departmentCodes=new Set(batchSections.map(s=>str(s.department_code)));
 const departments=(catalog.departments||[]).filter(d=>!departmentCodes.size||departmentCodes.has(str(d.code)));
 const yearLabel=(id:unknown)=>str((catalog.years||[]).find(y=>str(y.id)===str(id))?.label);
 const semesters=(catalog.semesters||[]).filter(s=>semesterFits(s,value.batch_id,value.department_code)).sort((a,b)=>(a.wizard_links&&b.wizard_links?Number(a.number)-Number(b.number):0)||yearLabel(b.academic_year_id).localeCompare(yearLabel(a.academic_year_id))||Number(a.number)-Number(b.number));
 const sections=batchSections.filter(s=>!value.department_code||str(s.department_code)===value.department_code).sort((a,b)=>str(a.name).localeCompare(str(b.name),undefined,{numeric:true}));
 const showSection=section!==undefined&&!!onSection;
 const reset={batch_id:'',department_code:'',academic_year_id:'',semester_id:''};
 return <section className="erp-academic-filters" aria-label="Academic filters"><div className="erp-filter-heading"><strong>Academic filters</strong><button className="erp-quiet" disabled={loading||(!Object.values(value).some(Boolean)&&!year)} onClick={()=>{setYear('');onChange(emptyAcademicContext);}}>Clear filters</button></div><div className={`erp-filter-grid wizard-order${showSection?' with-section':''}`}>
 <label>Batch year<select aria-label="Filter batch year" disabled={loading} value={batchYear} onChange={e=>{setYear(e.target.value);onChange(reset);}}><option value="">Choose batch year</option>{years.map(y=><option key={y} value={y}>{y}</option>)}</select></label>
 <label>Degree<select aria-label="Filter degree" disabled={loading||!batchYear} value={value.batch_id} onChange={e=>onChange({...reset,batch_id:e.target.value})}><option value="">{batchYear?'Choose degree':'Choose batch year first'}</option>{degrees.map(b=><option key={str(b.id)} value={str(b.id)}>{str(b.program_code)}</option>)}</select></label>
 <label>Department<select aria-label="Filter department" disabled={loading||!value.batch_id} value={value.department_code} onChange={e=>onChange({department_code:e.target.value,academic_year_id:'',semester_id:''})}><option value="">{value.batch_id?'All departments':'Choose degree first'}</option>{departments.map(d=><option key={str(d.code)} value={str(d.code)}>{str(d.display_name||d.code)}</option>)}</select></label>
 <label>Semester<select aria-label="Filter semester" disabled={loading||!value.batch_id} value={value.semester_id} onChange={e=>{const s=semesters.find(x=>str(x.id)===e.target.value);onChange({semester_id:e.target.value,academic_year_id:s?str(s.academic_year_id):''});}}><option value="">{!value.batch_id?'Choose degree first':semesters.length?'All semesters':'No semesters yet'}</option>{semesters.map(s=><option key={str(s.id)} value={str(s.id)}>Semester {str(s.number)}{yearLabel(s.academic_year_id)?` · ${yearLabel(s.academic_year_id)}`:''}</option>)}</select></label>
 {showSection&&<label>Section<select aria-label="Filter section" disabled={loading||!value.batch_id} value={section} onChange={e=>onSection!(e.target.value)}><option value="">{value.batch_id?'All sections':'Choose degree first'}</option>{sections.map(s=><option key={str(s.id)} value={str(s.id)}>{str(s.name)}</option>)}</select></label>}</div>
 {loading?<p role="status">Loading academic options…</p>:failed.length?<p role="alert">Could not load {failed.join(', ')}. <button className="erp-quiet" onClick={()=>setRevision(r=>r+1)}>Retry filters</button></p>:!catalog.years?.length||!catalog.batches?.length||!catalog.sections?.length?<p>Academic setup needs years, batches and class sections. {onSetup&&<button className="erp-option-refresh" onClick={onSetup}>Complete academic setup</button>}</p>:<p>Same order as the Master Wizard. Selections stay with you across service tabs and pre-fill uploads.</p>}
 </section>;
}
