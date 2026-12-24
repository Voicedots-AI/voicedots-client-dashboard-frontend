import {
  WizardTableCard,
  WizardCardHeader,
  WizardFiltersButton,
  WizardRefreshButton,
  WizardPrimaryButton,
  WizardIconButton,
  WizardFilterBar,
  WizardFilterField,
  WizardFilterInput,
  WizardFilterSelect,
  WizardTable,
  WizardTableHeader,
  WizardTableRow,
  WizardTableCell,
  WizardTableFooter,
} from './WizardTableComponents';
import {createScopedResource} from '@/lib/scopedResource';
import {apiClient} from '@/api/apiClient';
import {shortDegreeName} from './academicDegreeLabel';
import GDSelect from './GDSelect';
import {selectAcademicParent} from './wizardSelection';
import StudentImportDialog from './StudentImportDialog';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {useSearchParams} from 'react-router-dom';
import {Plus,Pencil,Trash2,X,RefreshCw,Layers,Upload,Building2,SlidersHorizontal,GraduationCap,Calendar,Network} from 'lucide-react';
import {collegeApi,collegeError} from '@/api/collegeApi';
import './wizard-academic-tables.css';
export type Batch={id:string;label:string;entry_year:number;end_year:number;is_active:boolean;updated_at:string};
type Degree={id:string;batch_id:string;program_code:string;updated_at:string;catalog_department_code?:string;department_id?:string;total_semesters?:number;total_sections?:number|null;is_active?:boolean};
type Department={id:string;batch_degree_id:string;department_code:string;total_semesters:number;updated_at:string};
type Semester={id:string;department_id:string;number:number;starts_on:string;ends_on:string;is_active:boolean;updated_at:string};
type Section={id:string;department_id:string;name:string;updated_at:string};
type Program={code:string;display_name:string;total_semesters:number;total_sections?:number|null;is_active:boolean;updated_at:string};
type CatalogDepartment={code:string;display_name:string;program_codes:string[];is_active:boolean;updated_at:string};
export type Structure={batch:Batch[];degree:Degree[];department:Department[];semester:Semester[];section:Section[];enrollment?:{student_id:string;semester_id:string;section_id:string|null}[]};
export type AcademicSelection={semesterId:string;semesterNumber:number;program:string;department:string;batchLabel:string;graduationYear:number;sections?:{id:string;name:string}[]};
type Kind='batch'|'degree'|'department'|'semester'|'section';
type Row=Batch|Degree|Department|Semester|Section;
const academicResource=createScopedResource<[Structure,{degrees:Program[];departments:CatalogDepartment[]}]>();
apiClient.interceptors.response.use(response=>{if(response.config.method?.toLowerCase()!=='get')academicResource.clear();return response;});
const empty:Structure={batch:[],degree:[],department:[],semester:[],section:[]};
const batchRange=(batch:Batch)=>`${batch.entry_year}-${batch.end_year}`;
const titles:Record<Kind,string>={batch:'Batch',degree:'Degree',department:'Department',semester:'Semester',section:'Section'};
export default function WizardAcademicStructure({mode,onChanged,onSelection,onFilterChange,extraActions,extraFilterField}:{onFilterChange?:(filters:Record<string,string>)=>void;mode:Kind|'students';onChanged:()=>void;onSelection?:(selection:AcademicSelection|null)=>void;extraActions?:React.ReactNode;extraFilterField?:React.ReactNode}){
 const [params,setParams]=useSearchParams(),[data,setData]=useState(empty),[programs,setPrograms]=useState<Program[]>([]),[departments,setDepartments]=useState<CatalogDepartment[]>([]),[version,setVersion]=useState(0),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[showFilters,setShowFilters]=useState(false),[search,setSearch]=useState(''),[status,setStatus]=useState(''),[page,setPage]=useState(0),[editor,setEditor]=useState<{kind:Kind;row?:Row}|null>(null),[remove,setRemove]=useState<{kind:Kind;row:Row;allSections?:boolean;sectionIds?:string[]}|null>(null),[code,setCode]=useState(''),[sectionDept,setSectionDept]=useState(''),[departmentPrograms,setDepartmentPrograms]=useState<string[]>([]),[departmentProgram,setDepartmentProgram]=useState(''),[createDepartment,setCreateDepartment]=useState(false),[choosingDepartment,setChoosingDepartment]=useState(''),[departmentChoice,setDepartmentChoice]=useState(''),[linkDepartmentCode,setLinkDepartmentCode]=useState('');
 const dialog=useRef<HTMLDialogElement>(null),departmentDialog=useRef<HTMLDialogElement>(null),pending=useRef(false);
 const batchId=params.get('batchYear')||'',degreeId=params.get('batchDegree')||'',departmentId=params.get('batchDepartment')||'',semesterId=params.get('batchSemester')||'';
 const batch=data.batch.find(b=>b.id===batchId),degree=data.degree.find(d=>d.id===degreeId&&d.batch_id===batchId),department=data.department.find(d=>d.id===departmentId&&d.batch_degree_id===degree?.id),semester=data.semester.find(s=>s.id===semesterId&&s.department_id===department?.id);
 const shortProgram=(code:string)=>shortDegreeName(code,programs.find(p=>p.code===code)?.display_name);
 const periodLabel=(date:string)=>new Date(date+'T00:00:00').toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'});
 const semesterOwner=(row:Semester)=>{const d=data.department.find(d=>d.id===row.department_id),g=data.degree.find(g=>g.id===d?.batch_degree_id),b=data.batch.find(b=>b.id===g?.batch_id);return [d?deptName(d.department_code):'',g?shortProgram(g.program_code):'',b?.label].filter(Boolean).join(' · ');};
 const [importing,setImporting]=useState(false);
 const programName=shortProgram;
 const degreeLabel=(row:Degree)=>programName(row.program_code);
 const deptName=(code:string)=>departments.find(d=>d.code===code)?.display_name||code;
 const departmentProgramsInBatch=(row:Department)=>{const owner=data.degree.find(g=>g.id===row.batch_degree_id);return [...new Set(data.department.filter(d=>d.department_code===row.department_code&&data.degree.some(g=>g.id===d.batch_degree_id&&g.batch_id===owner?.batch_id)).map(d=>data.degree.find(g=>g.id===d.batch_degree_id)!.program_code))].sort();};
 const degreeChoices=data.degree.filter(d=>d.batch_id===batch?.id),deptChoices=data.department.filter(d=>d.batch_degree_id===degree?.id),semesterChoices=data.semester.filter(s=>s.department_id===department?.id).sort((a,b)=>a.number-b.number);
 useEffect(()=>{
  let active=true;
  const scope=localStorage.getItem('access_token')||'';
  if(version)academicResource.clear();
  const cached=academicResource.peek(scope);
  if(cached){setData(cached[0]);setPrograms(cached[1].degrees);setDepartments(cached[1].departments);}
  setLoading(!cached);setError('');
  // Shared reads survive step unmounts; cancellation here previously restarted
  // both requests on every click (including StrictMode's effect replay).
  academicResource.load(scope,()=>Promise.all([collegeApi.get<Structure>('master/structure'),collegeApi.get<{degrees:Program[];departments:CatalogDepartment[]}>('master/academics')])).then(([s,a])=>{
    if(!active)return;setData(s);setPrograms(a.degrees);setDepartments(a.departments);
  }).catch(e=>{if(active)setError(collegeError(e));}).finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;};
 },[version]);
 useEffect(()=>{setPage(0);setSearch('');setStatus('');},[mode]);
 useEffect(()=>{if(mode==='semester'||mode==='students'){setPage(0);setSearch('');setStatus('');}},[mode,batchId,degreeId,departmentId]);
 useEffect(()=>{if(editor||remove)dialog.current?.showModal();},[editor,remove]);
 useEffect(()=>{if(choosingDepartment)departmentDialog.current?.showModal();},[choosingDepartment]);
 useEffect(()=>{if(editor?.kind==='department'&&!editor.row&&!createDepartment&&code&&code!==linkDepartmentCode&&departments.some(d=>d.code===code&&!departmentPrograms.some(p=>d.program_codes.includes(p))))setCode('');},[editor,createDepartment,code,departmentPrograms,departments,linkDepartmentCode]);
 useEffect(()=>{
  if(editor?.kind!=='department'||editor.row)return;
  const allowed=new Set(data.degree.filter(g=>g.batch_id===batchId&&g.is_active!==false).map(g=>g.program_code));
  setDepartmentPrograms(previous=>{const next=previous.filter(p=>allowed.has(p));return next.length===previous.length?previous:next;});
  setDepartmentProgram(previous=>allowed.has(previous)?previous:'');
 },[batchId,data.degree,editor]);
 useEffect(()=>{onSelection?.(semester&&batch&&degree&&department?{semesterId:semester.id,semesterNumber:semester.number,program:degree.program_code,department:department.department_code,batchLabel:batch.label,graduationYear:batch.end_year,sections:data.section.filter(s=>s.department_id===department.id)}:null);},[semester?.id,semester?.number,batch?.label,batch?.entry_year,degree?.program_code,department?.department_code,department?.total_semesters,data.section,onSelection]);
 useEffect(()=>{onFilterChange?.({...batch?{batch_label:batch.label}:{},...degree?{program:degree.program_code}:{},...department?{department:department.department_code}:{}});},[batch?.label,degree?.program_code,department?.department_code,onFilterChange]);
 function choose(key:string,value:string){setParams(old=>selectAcademicParent(old,key,value));setSectionDept('');}
 function toggleRow(key:string,value:string){choose(key,params.get(key)===value?'':value);}
 function useDepartment(id:string){const selected=data.department.find(d=>d.id===id),offering=data.degree.find(g=>g.id===selected?.batch_degree_id);if(!selected||!offering)return;setParams(old=>{const next=new URLSearchParams(old);next.set('batchYear',offering.batch_id);next.set('batchDegree',offering.id);next.set('batchDepartment',selected.id);next.delete('batchSemester');return next;});setChoosingDepartment('');departmentDialog.current?.close();}

 function close(){if(busy)return;setEditor(null);setRemove(null);setError('');dialog.current?.close();}
 function open(kind:Kind,row?:Row){setError('');if(kind==='semester'&&row&&'department_id'in row){const d=data.department.find(d=>d.id===row.department_id),g=data.degree.find(g=>g.id===d?.batch_degree_id);if(d&&g)setParams(old=>{const next=new URLSearchParams(old);next.set('batchYear',g.batch_id);next.set('batchDegree',g.id);next.set('batchDepartment',d.id);next.set('batchSemester',row.id);return next;});}if(kind==='department'){setLinkDepartmentCode('');setCreateDepartment(false);setDepartmentProgram(degree?.program_code||'');setDepartmentPrograms(row&&'department_code'in row?departmentProgramsInBatch(row as Department):degree?[degree.program_code]:[]);if(row&&'batch_degree_id'in row&&row.batch_degree_id){const offering=data.degree.find(d=>d.id===row.batch_degree_id);if(offering)setParams(old=>{const next=new URLSearchParams(old);next.set('batchYear',offering.batch_id);next.set('batchDegree',offering.id);return next;});}}if(kind==='section'&&row&&'department_id'in row&&row.department_id)setSectionDept(row.department_id);setCode(row&&'department_code'in row?row.department_code:row&&'program_code'in row?row.program_code:'');setEditor({kind,row});}
 async function mutate(payload:Record<string,unknown>,endpoint='master/structure/actions',keepOpen=false){if(pending.current)return;pending.current=true;setBusy(true);setError('');try{const result=await collegeApi.save<{key:string;batch_degree_id?:string;removed?:boolean}>(endpoint,payload);if(keepOpen){setVersion(v=>v+1);onChanged();setNotice('Semester saved. Add another semester.');setEditor({kind:'semester'});return;}if(result.removed){choose('batchDepartment','');}setEditor(null);setRemove(null);dialog.current?.close();setVersion(v=>v+1);onChanged();setNotice(payload.action==='delete_sections'?'All sections removed.':payload.action?.toString().startsWith('delete')?'Record removed.':'Changes saved.');if(payload.kind==='department'&&payload.key&&result.batch_degree_id){setParams(old=>{const next=new URLSearchParams(old);next.set('batchDegree',result.batch_degree_id!);next.set('batchDepartment',result.key);next.delete('batchSemester');return next;});}if(payload.action==='delete'){const key=payload.kind==='batch'?'batchYear':payload.kind==='degree'?'batchDegree':payload.kind==='department'?'batchDepartment':payload.kind==='semester'?'batchSemester':'';if(key&&params.get(key)===payload.key)choose(key,'');}if(payload.action!=='delete'&&!payload.key){const key=payload.kind==='batch'?'batchYear':payload.kind==='degree'?'batchDegree':payload.kind==='department'?'batchDepartment':payload.kind==='semester'?'batchSemester':'';if(payload.kind==='degree'){setParams(old=>{const next=new URLSearchParams(old);next.set('batchYear',String(payload.parent_id));next.set('batchDegree',result.key);next.delete('batchDepartment');next.delete('batchSemester');return next;});}else if(payload.kind==='department'&&result.batch_degree_id){setParams(old=>{const next=new URLSearchParams(old);next.set('batchYear',String(payload.batch_id));next.set('batchDegree',result.batch_degree_id!);next.set('batchDepartment',result.key);next.delete('batchSemester');return next;});}else if(key)choose(key,result.key);}}catch(e){setError(collegeError(e));}finally{pending.current=false;setBusy(false);}}
 function save(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!editor)return;const f=new FormData(e.currentTarget),kind=editor.kind,row=editor.row;if(kind==='degree'&&!row&&!String(f.get('batch_id')||'').trim()){setError('Select a batch year.');return;}if(kind==='degree'&&!code.trim()){setError('Enter a degree code or select an existing degree.');return;}if(kind==='semester'&&!row&&(!batch||!degree||!department)){setError('Select batch year, degree, and department.');return;}if(kind==='batch'){const label=String(f.get('label')||'').trim(),start=Number(f.get('entry_year')),end=Number(f.get('end_year')),years=/^(\d{4})(?:-(\d{4}))?$/.exec(label);if(!years||Number(years[1])!==start||(years[2]&&Number(years[2])!==end)){setError('Enter the start year (2026) or the matching start-end range (2026-2027).');return;}if(end<=start){setError('End year must be later than start year.');return;}}if(kind==='department'&&!code.trim()){setError('Select an existing department or click Add New Department and enter its details.');return;}if(kind==='department'&&!row&&departmentPrograms.some(p=>!degreeChoices.some(g=>g.program_code===p&&g.is_active!==false))){setError('Choose degrees configured for the selected batch year.');return;}if(kind==='department'&&!row&&!departmentPrograms.length){setError('Keep at least one degree selected, or use Delete Department to remove this offering.');return;}if(kind==='department'&&row?.id.startsWith('catalog-department:')){const saved=departments.find(d=>d.code===(row as Department).department_code);if(!saved)return;void mutate({action:'save_department',key:saved.code,expected_updated_at:saved.updated_at,code:code.toUpperCase(),display_name:f.get('display_name'),program_codes:departmentPrograms,expected_program_codes:saved.program_codes,is_active:f.get('status')==='active'},'master/academics/actions');return;}const fields=kind==='batch'?{label:f.get('label'),entry_year:Number(f.get('entry_year')),end_year:Number(f.get('end_year')),is_active:f.get('status')==='active'}:kind==='degree'?{code,display_name:f.get('display_name')||undefined,total_semesters:f.get('total_semesters')?Number(f.get('total_semesters')):undefined,total_sections:Number(f.get('total_sections')),parent_id:String(f.get('batch_id')||(row&&'batch_id'in row?row.batch_id:batchId)),is_active:f.get('status')!=='inactive'}:kind==='department'?{code:code.toUpperCase(),display_name:f.get('display_name')||undefined,total_semesters:f.get('total_semesters')?Number(f.get('total_semesters')):programs.find(p=>p.code===departmentPrograms[0])?.total_semesters||8,program_codes:departmentPrograms,...(row?{parent_id:degreeId,expected_program_codes:departmentProgramsInBatch(row as Department)}:{batch_id:batchId}),is_active:f.get('status')!=='inactive'}:kind==='semester'?{parent_id:row&&'department_id'in row?row.department_id:departmentId,number:Number(f.get('number')),starts_on:f.get('starts_on'),ends_on:f.get('ends_on'),is_active:f.get('status')==='active'}:{parent_id:row&&'department_id'in row?row.department_id:String(f.get('section_department_id')||sectionDept),label:f.get('label')};void mutate({action:'save',kind,...(row?{key:row.id,expected_updated_at:row.updated_at}:{}),...fields},'master/structure/actions',kind==='semester'&&!row&&(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')==='add-another');}
 const sectionsFor=(id:string)=>data.section.filter(s=>s.department_id===id).sort((a,b)=>a.name.trim().localeCompare(b.name.trim(),'en',{sensitivity:'base'})||a.id.localeCompare(b.id));
 const kind=mode==='students'?'semester':mode;
 const rows:Row[]=kind==='batch'?data.batch:kind==='degree'?(batch?degreeChoices:data.degree):kind==='department'?(degree?deptChoices:batch?data.department.filter(d=>data.degree.some(g=>g.id===d.batch_degree_id&&g.batch_id===batch.id)):data.department):kind==='semester'?(department?semesterChoices:data.semester.filter(s=>(!degree||data.department.some(d=>d.id===s.department_id&&d.batch_degree_id===degree.id))&&(!batch||data.department.some(d=>d.id===s.department_id&&data.degree.some(g=>g.id===d.batch_degree_id&&g.batch_id===batch.id))))):sectionsFor(sectionDept);
 const name=(r:Row)=>'entry_year'in r?batchRange(r):'label'in r?r.label:'program_code'in r?degreeLabel(r):'department_code'in r?deptName(r.department_code):'number'in r?`Semester ${r.number}`:r.name;
 const active=(r:Row)=>'is_active'in r?r.is_active:'program_code'in r?programs.find(p=>p.code===r.program_code)?.is_active??false:'department_code'in r?departments.find(d=>d.code===r.department_code)?.is_active??false:true;
 const orderedRows=[...rows].sort((a,b)=>'number'in a&&'number'in b?a.number-b.number||semesterOwner(a).localeCompare(semesterOwner(b))||a.id.localeCompare(b.id):0);
 const filtered=orderedRows.filter(r=>(!search||`${name(r)} ${'department_code'in r?r.department_code:'program_code'in r?r.program_code:''}`.toLowerCase().includes(search.toLowerCase()))&&(!status||active(r)===(status==='active'))),maxPage=Math.max(0,Math.ceil(filtered.length/8)-1),currentPage=Math.min(page,maxPage),visible=filtered.slice(currentPage*8,(currentPage+1)*8);
 const ready=true;
 const overlappingSemesters=data.semester.filter(s=>s.is_active&&(!department||s.department_id===department.id)&&data.semester.some(other=>other.id!==s.id&&other.is_active&&other.department_id===s.department_id&&other.starts_on<=s.ends_on&&other.ends_on>=s.starts_on));
  const actions = (k: Kind, r: Row) => (
    <div className="flex gap-[12px] items-center">
      <button
        type="button"
        aria-label={`Edit ${titles[k].toLowerCase()} ${name(r)}`}
        onClick={() => open(k, r)}
        className="text-[#2563eb] dark:text-blue-400 hover:opacity-80 transition cursor-pointer p-1"
      >
        <Pencil size={16} />
      </button>
      <button
        type="button"
        title={`Delete ${titles[k]}`}
        aria-label={`Delete ${titles[k].toLowerCase()} ${name(r)}`}
        onClick={() => { setError(''); setRemove({ kind: k, row: r }); }}
        className="text-[#ef4444] dark:text-red-400 hover:opacity-80 transition cursor-pointer p-1"
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
  const badge = (r: Row) => {
    const isAct = active(r);
    return (
      <span
        className={`inline-flex items-center px-[11px] py-[3px] rounded-full text-[11px] font-normal leading-[16px] ${
          isAct
            ? 'bg-[#ecfdf5] dark:bg-emerald-950/40 border border-[rgba(167,243,208,0.5)] dark:border-emerald-800/60 text-[#047857] dark:text-emerald-400'
            : 'bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
        }`}
      >
        {isAct ? 'Active' : 'Inactive'}
      </span>
    );
  };
  const sectionCode = data.department.find(d => d.id === sectionDept)?.department_code || (sectionDept.startsWith('catalog-department:') ? sectionDept.slice('catalog-department:'.length) : '');
  const sectionParents = data.department.filter(d => d.id === sectionDept);
  const chosenProgram = programs.find(p => p.code === code);

  const academicFiltersPanel = (
    <WizardFilterBar columns={extraFilterField ? 5 : 4}>
      {extraFilterField}
      <WizardFilterField label="Batch Year" htmlFor="filter-batch-select">
        <WizardFilterSelect
          id="filter-batch-select"
          aria-label="Setup batch year"
          value={batch?.id || ''}
          onChange={e => choose('batchYear', e.target.value)}
        >
          <option value="">All batch years</option>
          {data.batch.map(b => (
            <option key={b.id} value={b.id}>{batchRange(b)}{!b.is_active ? ' (Inactive)' : ''}</option>
          ))}
        </WizardFilterSelect>
      </WizardFilterField>
      <WizardFilterField label="Degree" htmlFor="filter-degree-select">
        <WizardFilterSelect
          id="filter-degree-select"
          aria-label="Setup degree"
          disabled={!batch}
          value={degree?.id || ''}
          onChange={e => choose('batchDegree', e.target.value)}
        >
          <option value="">All degrees</option>
          {degreeChoices.map(d => (
            <option key={d.id} value={d.id}>{programName(d.program_code)}</option>
          ))}
        </WizardFilterSelect>
      </WizardFilterField>
      <WizardFilterField label="Department" htmlFor="filter-dept-select">
        <WizardFilterSelect
          id="filter-dept-select"
          aria-label="Setup department"
          disabled={!degree}
          value={department?.id || ''}
          onChange={e => choose('batchDepartment', e.target.value)}
        >
          <option value="">All departments</option>
          {deptChoices.map(d => (
            <option key={d.id} value={d.id}>{deptName(d.department_code)} ({d.total_semesters} semesters)</option>
          ))}
        </WizardFilterSelect>
      </WizardFilterField>
      <WizardFilterField label="Semester" htmlFor="filter-sem-select">
        <WizardFilterSelect
          id="filter-sem-select"
          aria-label="Setup semester"
          disabled={!department}
          value={semester?.id || ''}
          onChange={e => choose('batchSemester', e.target.value)}
        >
          <option value="">All semesters</option>
          {semesterChoices.map(s => (
            <option key={s.id} value={s.id}>Semester {s.number}</option>
          ))}
        </WizardFilterSelect>
      </WizardFilterField>
    </WizardFilterBar>
  );
  if (mode === 'students') {
    return loading ? (
      <div className="p-6 text-slate-500 text-[13px]" role="status">Loading academic filters…</div>
    ) : error ? (
      <div className="p-4 bg-red-50 text-red-700 rounded-lg text-[13px]" role="alert">{error}</div>
    ) : (
      academicFiltersPanel
    );
  }

  const currentKind: 'batch' | 'degree' | 'department' | 'semester' = mode === 'section' ? 'department' : mode;
  const meta = {
    batch: {
      title: 'Batch Year',
      subtitle: 'Manage admission batches for your institution.',
      icon: Building2,
      addLabel: 'Add Batch',
    },
    degree: {
      title: 'Degree',
      subtitle: 'Configure degree programs and curriculums for the selected batch.',
      icon: GraduationCap,
      addLabel: 'Add Degree',
    },
    department: {
      title: 'Department & Sections',
      subtitle: 'Manage academic departments, branch codes, and sections.',
      icon: Network,
      addLabel: 'Add Department',
    },
    semester: {
      title: 'Semester',
      subtitle: 'Configure semester calendars, duration, and periods.',
      icon: Calendar,
      addLabel: 'Add Semester',
    },
  }[currentKind];
  const StepIcon = meta.icon;

  return (
    <WizardTableCard dataName={`Section - ${meta.title}ContentCard`}>
      {/* Header: Title & Top Action Bar */}
      <WizardCardHeader
        icon={<StepIcon size={24} />}
        title={meta.title}
        subtitle={meta.subtitle}
        dataName="Header: Title & Top Action Bar"
        actions={
          <>
            {extraActions}
            <WizardFiltersButton
              active={showFilters}
              onClick={() => setShowFilters(v => !v)}
            />
            <WizardRefreshButton
              ariaLabel="Refresh academic structure"
              loading={loading}
              onClick={() => setVersion(v => v + 1)}
            />
            {mode === 'semester' && (
              <button
                type="button"
                onClick={() => setImporting(true)}
                className="bg-white dark:bg-slate-800 border border-[#e2e8f0] dark:border-slate-700 flex gap-[8px] items-center px-[13px] py-[9px] rounded-[8px] text-[#475569] dark:text-slate-300 text-[12px] hover:bg-slate-50 dark:hover:bg-slate-700/50 transition cursor-pointer select-none"
              >
                <Upload size={14} />
                <span>Import Students</span>
              </button>
            )}
            <WizardPrimaryButton
              disabled={!!error}
              onClick={() => open(currentKind)}
            >
              <Plus size={16} />
              <span>{meta.addLabel}</span>
            </WizardPrimaryButton>
          </>
        }
      />

      {/* Filter & Search Controls Bar */}
      {showFilters && (
        <WizardFilterBar
          columns={mode === 'batch' || mode === 'degree' ? 3 : mode === 'department' ? 4 : 5}
          clearAction={
            (batchId || degreeId || departmentId || semesterId || search || status) && (
              <button
                type="button"
                onClick={() => { choose('batchYear', ''); setSearch(''); setStatus(''); setPage(0); }}
                className="text-[12px] text-[#2563eb] dark:text-blue-400 hover:underline cursor-pointer"
              >
                Clear academic filters
              </button>
            )
          }
        >
          {/* Search Input */}
          <WizardFilterField label="Search" htmlFor="academic-search-input">
            <WizardFilterInput
              id="academic-search-input"
              type="search"
              aria-label={`Search ${titles[kind].toLowerCase()} records`}
              value={search}
              placeholder="Search records..."
              onChange={e => { setSearch(e.target.value); setPage(0); }}
            />
          </WizardFilterField>

          {/* Status Dropdown */}
          <WizardFilterField label="Status" htmlFor="academic-status-select">
            <WizardFilterSelect
              id="academic-status-select"
              aria-label="Filter academic status"
              value={status}
              onChange={e => { setStatus(e.target.value); setPage(0); }}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </WizardFilterSelect>
          </WizardFilterField>

          {/* Batch Year Dropdown */}
          <WizardFilterField
            label={mode === 'batch' ? 'Selected batch for next steps' : 'Batch Year'}
            htmlFor="academic-batch-select"
          >
            <WizardFilterSelect
              id="academic-batch-select"
              aria-label="Setup batch year"
              value={batch?.id || ''}
              onChange={e => choose('batchYear', e.target.value)}
            >
              <option value="">All batch years</option>
              {data.batch.map(b => (
                <option key={b.id} value={b.id}>
                  {batchRange(b)}{!b.is_active ? ' (Inactive)' : ''}
                </option>
              ))}
            </WizardFilterSelect>
          </WizardFilterField>

          {/* Degree Dropdown (when applicable) */}
          {mode !== 'batch' && mode !== 'degree' && (
            <WizardFilterField label="Degree" htmlFor="academic-degree-select">
              <WizardFilterSelect
                id="academic-degree-select"
                aria-label="Setup degree"
                disabled={!batch}
                value={degree?.id || ''}
                onChange={e => choose('batchDegree', e.target.value)}
              >
                <option value="">All degrees</option>
                {degreeChoices.map(d => (
                  <option key={d.id} value={d.id}>{programName(d.program_code)}</option>
                ))}
              </WizardFilterSelect>
            </WizardFilterField>
          )}

          {/* Department Dropdown (for semester) */}
          {mode === 'semester' && (
            <WizardFilterField label="Department" htmlFor="academic-dept-select">
              <WizardFilterSelect
                id="academic-dept-select"
                aria-label="Setup department"
                disabled={!degree}
                value={department?.id || ''}
                onChange={e => choose('batchDepartment', e.target.value)}
              >
                <option value="">All departments</option>
                {deptChoices.map(d => (
                  <option key={d.id} value={d.id}>{deptName(d.department_code)} ({d.total_semesters} semesters)</option>
                ))}
              </WizardFilterSelect>
            </WizardFilterField>
          )}
        </WizardFilterBar>
      )}

      {/* Selected context banner */}
      {(batch || degree || department) && mode !== 'batch' && (
        <div className="px-[24px] py-[10px] bg-slate-50/70 dark:bg-slate-800/20 border-b border-[#f1f5f9] dark:border-slate-800 text-[12px] text-[#64748b] dark:text-slate-400">
          <span>Active context: </span>
          <span className="font-semibold text-[#0f172a] dark:text-white">
            {[
              batch ? batchRange(batch) : null,
              degree ? programName(degree.program_code) : null,
              department ? deptName(department.department_code) : null,
            ].filter(Boolean).join(' · ')}
          </span>
        </div>
      )}

      {/* Notices & Alerts */}
      {mode === 'semester' && overlappingSemesters.length > 0 && (
        <div role="alert" className="m-6 mb-0 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-amber-800 dark:text-amber-200 text-[13px]">
          Overlapping active semester dates need review: {overlappingSemesters.map(s => `Semester ${s.number} (${semesterOwner(s)}): ${s.starts_on} to ${s.ends_on}`).join('; ')}. Edit the dates to keep the academic calendar consistent.
        </div>
      )}
      {error && !editor && !remove && (
        <div role="alert" className="m-6 mb-0 p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-800 dark:text-red-200 text-[13px] flex items-center justify-between gap-3">
          <span>{error}</span>
          <button onClick={() => setVersion(v => v + 1)} className="underline font-semibold hover:text-red-900 cursor-pointer">
            Retry
          </button>
        </div>
      )}
      {notice && (
        <div role="status" className="m-6 mb-0 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-emerald-800 dark:text-emerald-200 text-[12px]">
          {notice}
        </div>
      )}

      {/* Main Data Table */}
      {loading ? (
        <div className="p-12 text-center text-slate-500 dark:text-slate-400 text-[13px]" role="status">
          Loading {titles[kind].toLowerCase()} records…
        </div>
      ) : (
        <>
          <WizardTable minWidth={760} dataName={`${meta.title} Data Table → Table`}>
            <WizardTableHeader
              headers={
                currentKind === 'batch'
                  ? ['Batch Year', 'Start Year', 'End Year', 'Status', 'Actions']
                  : currentKind === 'degree'
                  ? ['Degree Name', 'Total Semesters', 'Total Sections', 'Status', 'Actions']
                  : currentKind === 'department'
                  ? ['Department', 'Branch Code', 'Programs', 'Sections', 'Status', 'Actions']
                  : ['Sem. No.', 'Semester Name', 'Academic Period', 'Status', 'Actions']
              }
            />
              <tbody>
                {visible.map(r => {
                  if (currentKind === 'batch') {
                    const b = r as Batch;
                    const isSelected = batch?.id === b.id;
                    return (
                      <tr
                        key={b.id}
                        className={`border-b border-[#f1f5f9] dark:border-slate-800 transition hover:bg-slate-50/50 dark:hover:bg-slate-800/40 ${
                          isSelected ? 'bg-[#eff6ff]/40 dark:bg-blue-950/20' : ''
                        }`}
                      >
                        <td className="px-[24px] py-[18px]">
                          <button
                            type="button"
                            onClick={() => toggleRow('batchYear', b.id)}
                            aria-pressed={isSelected}
                            className="text-left font-bold text-[#0f172a] dark:text-white text-[12px] hover:text-[#2563eb] dark:hover:text-blue-400 transition cursor-pointer"
                          >
                            {batchRange(b)}
                          </button>
                        </td>
                        <td className="px-[24px] py-[18px] text-[#475569] dark:text-slate-300 text-[12px]">{b.entry_year}</td>
                        <td className="px-[24px] py-[18px] text-[#475569] dark:text-slate-300 text-[12px]">{b.end_year}</td>
                        <td className="px-[24px] py-[16px]">{badge(b)}</td>
                        <td className="px-[24px] py-[16px]">{actions('batch', b)}</td>
                      </tr>
                    );
                  }
                  if (currentKind === 'degree') {
                    const d = r as Degree;
                    const isSelected = degree?.id === d.id;
                    return (
                      <tr
                        key={d.id}
                        className={`border-b border-[#f1f5f9] dark:border-slate-800 transition hover:bg-slate-50/50 dark:hover:bg-slate-800/40 ${
                          isSelected ? 'bg-[#eff6ff]/40 dark:bg-blue-950/20' : ''
                        }`}
                      >
                        <td className="px-[24px] py-[18px]">
                          <button
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => {
                              if (degree?.id === d.id && (!d.department_id || department?.id === d.department_id)) {
                                choose('batchDegree', '');
                                return;
                              }
                              if (d.department_id) useDepartment(d.department_id);
                              else setParams(old => {
                                const next = selectAcademicParent(old, 'batchYear', d.batch_id);
                                next.set('batchDegree', d.id);
                                return next;
                              });
                            }}
                            className="text-left font-bold text-[#0f172a] dark:text-white text-[12px] hover:text-[#2563eb] dark:hover:text-blue-400 transition cursor-pointer"
                          >
                            <div>{degreeLabel(d)}</div>
                            {!batch && (
                              <small className="block text-[11px] font-normal text-[#64748b] dark:text-slate-400 mt-0.5">
                                {data.batch.find(b => b.id === d.batch_id)?.label}
                              </small>
                            )}
                          </button>
                        </td>
                        <td className="px-[24px] py-[18px] text-[#475569] dark:text-slate-300 text-[12px]">
                          {d.total_semesters ?? programs.find(p => p.code === d.program_code)?.total_semesters ?? '—'}
                        </td>
                        <td className="px-[24px] py-[18px] text-[#475569] dark:text-slate-300 text-[12px]">
                          {d.total_sections ?? 'Not set'}
                        </td>
                        <td className="px-[24px] py-[16px]">{badge(d)}</td>
                        <td className="px-[24px] py-[16px]">{actions('degree', d)}</td>
                      </tr>
                    );
                  }
                  if (currentKind === 'department') {
                    const dept = r as Department;
                    const isSelected = department?.id === dept.id;
                    const offering = data.degree.find(g => g.id === dept.batch_degree_id);
                    return (
                      <tr
                        key={dept.id}
                        className={`border-b border-[#f1f5f9] dark:border-slate-800 transition hover:bg-slate-50/50 dark:hover:bg-slate-800/40 ${
                          isSelected ? 'bg-[#eff6ff]/40 dark:bg-blue-950/20' : ''
                        }`}
                      >
                        <td className="px-[24px] py-[18px]">
                          <button
                            type="button"
                            aria-label={`Select department ${deptName(dept.department_code)}`}
                            aria-pressed={isSelected}
                            onClick={() => department?.id === dept.id ? choose('batchDepartment', '') : useDepartment(dept.id)}
                            className="text-left font-bold text-[#0f172a] dark:text-white text-[12px] hover:text-[#2563eb] dark:hover:text-blue-400 transition cursor-pointer"
                          >
                            <div>{deptName(dept.department_code)}</div>
                            {!degree && (
                              <small className="block text-[11px] font-normal text-[#64748b] dark:text-slate-400 mt-0.5">
                                {offering ? programName(offering.program_code) : ''} · {data.batch.find(b => b.id === offering?.batch_id)?.label || ''}
                              </small>
                            )}
                          </button>
                        </td>
                        <td className="px-[24px] py-[18px] text-[#475569] dark:text-slate-300 text-[12px]">{dept.department_code}</td>
                        <td className="px-[24px] py-[18px] text-[#475569] dark:text-slate-300 text-[12px]">
                          {departmentProgramsInBatch(dept).map(shortProgram).join(', ') || '—'}
                        </td>
                        <td className="px-[24px] py-[18px]">
                          <button
                            type="button"
                            aria-label={`Manage sections for ${name(dept)}`}
                            onClick={() => setSectionDept(sectionDept === dept.id ? '' : dept.id)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-[12px] font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition cursor-pointer"
                          >
                            <Layers size={14} />
                            <span>{data.section.filter(s => s.department_id === dept.id).length} Sections</span>
                          </button>
                        </td>
                        <td className="px-[24px] py-[16px]">{badge(dept)}</td>
                        <td className="px-[24px] py-[16px]">{actions('department', dept)}</td>
                      </tr>
                    );
                  }
                  if (currentKind === 'semester') {
                    const s = r as Semester;
                    const isSelected = semester?.id === s.id;
                    return (
                      <tr
                        key={s.id}
                        className={`border-b border-[#f1f5f9] dark:border-slate-800 transition hover:bg-slate-50/50 dark:hover:bg-slate-800/40 ${
                          isSelected ? 'bg-[#eff6ff]/40 dark:bg-blue-950/20' : ''
                        }`}
                      >
                        <td className="px-[24px] py-[18px] text-[#475569] dark:text-slate-300 text-[12px] font-medium">{s.number}</td>
                        <td className="px-[24px] py-[18px]">
                          <button
                            type="button"
                            title="Select semester"
                            aria-label={`Select Semester ${s.number} — ${semesterOwner(s)}`}
                            onClick={() => {
                              if (semester?.id === s.id) {
                                choose('batchSemester', '');
                                return;
                              }
                              const owner = data.department.find(d => d.id === s.department_id);
                              if (owner) {
                                useDepartment(owner.id);
                                setParams(old => {
                                  const next = new URLSearchParams(old);
                                  next.set('batchSemester', s.id);
                                  return next;
                                });
                              }
                            }}
                            aria-pressed={isSelected}
                            className="text-left font-bold text-[#0f172a] dark:text-white text-[12px] hover:text-[#2563eb] dark:hover:text-blue-400 transition cursor-pointer"
                          >
                            <div>Semester {s.number}</div>
                            {!department && (
                              <small className="block text-[11px] font-normal text-[#64748b] dark:text-slate-400 mt-0.5">
                                {semesterOwner(s)}
                              </small>
                            )}
                          </button>
                        </td>
                        <td className="px-[24px] py-[18px] text-[#475569] dark:text-slate-300 text-[12px]">
                          {periodLabel(s.starts_on)} – {periodLabel(s.ends_on)}
                        </td>
                        <td className="px-[24px] py-[16px]">{badge(s)}</td>
                        <td className="px-[24px] py-[16px]">{actions('semester', s)}</td>
                      </tr>
                    );
                  }
                  return null;
                })}
                {!visible.length && (
                  <tr>
                    <td colSpan={currentKind === 'department' ? 6 : 5} className="text-center py-12 px-6 text-[#64748b] dark:text-slate-400 text-[13px]">
                      {filtered.length === 0 && rows.length > 0
                        ? 'No records match your filters.'
                        : `No ${titles[currentKind].toLowerCase()} records configured here yet.`}
                    </td>
                  </tr>
                )}
              </tbody>
          </WizardTable>

          {/* Department Sections Sub-table */}
          {mode === 'department' && sectionDept && !!sectionCode && (
            <div className="border-[#f1f5f9] dark:border-slate-800 border-t bg-slate-50/50 dark:bg-slate-900/50 p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="text-[15px] font-bold text-[#0f172a] dark:text-white m-0">
                    Sections — {deptName(sectionCode)}
                  </h3>
                  <p className="text-[12px] text-[#64748b] dark:text-slate-400 m-0">
                    Configure individual student sections for this department.
                  </p>
                </div>
                <div className="flex gap-2 items-center">
                  <button
                    type="button"
                    className="bg-white dark:bg-slate-800 border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 px-3 py-1.5 rounded-[8px] text-[12px] font-semibold hover:bg-red-50 dark:hover:bg-red-950/30 transition disabled:opacity-40 cursor-pointer"
                    disabled={!sectionsFor(sectionDept).length || busy}
                    onClick={() => {
                      setError('');
                      setRemove({
                        kind: 'department',
                        row: sectionParents[0],
                        allSections: true,
                        sectionIds: sectionsFor(sectionDept).map(s => s.id),
                      });
                    }}
                  >
                    Remove all sections
                  </button>
                  <button
                    type="button"
                    className="bg-[#16a34a] hover:bg-[#15803d] text-white flex gap-1.5 items-center px-3 py-1.5 rounded-[8px] text-[12px] font-semibold transition disabled:opacity-40 cursor-pointer"
                    disabled={!sectionParents.length}
                    onClick={() => open('section')}
                  >
                    <Plus size={15} />
                    <span>Add Section</span>
                  </button>
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-[#e2e8f0] dark:border-slate-800 rounded-[12px] overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[rgba(248,250,252,0.3)] dark:bg-slate-800/20 border-b border-[#f1f5f9] dark:border-slate-800">
                      <th className="px-6 py-3 text-[#475569] dark:text-slate-400 text-[11px] font-bold tracking-[0.55px] uppercase">
                        Section
                      </th>
                      <th className="px-6 py-3 text-[#475569] dark:text-slate-400 text-[11px] font-bold tracking-[0.55px] uppercase text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sectionsFor(sectionDept).map(s => (
                      <tr key={s.id} className="border-b border-[#f1f5f9] dark:border-slate-800 hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                        <td className="px-6 py-3 text-[12px] font-semibold text-[#0f172a] dark:text-white">
                          {s.name}
                        </td>
                        <td className="px-6 py-3 text-right">
                          <div className="flex gap-2 justify-end">
                            <button
                              type="button"
                              aria-label={`Edit section ${s.name}`}
                              onClick={() => open('section', s)}
                              className="text-[#2563eb] dark:text-blue-400 p-1 hover:opacity-80 transition cursor-pointer"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete section ${s.name}`}
                              onClick={() => { setError(''); setRemove({ kind: 'section', row: s }); }}
                              className="text-[#ef4444] dark:text-red-400 p-1 hover:opacity-80 transition cursor-pointer"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!sectionsFor(sectionDept).length && (
                      <tr>
                        <td colSpan={2} className="px-6 py-6 text-center text-[12px] text-slate-500">
                          No sections configured for this department yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Table Count Indicator / Pagination */}
          <WizardTableFooter
            totalCount={filtered.length}
            page={currentPage}
            pageSize={8}
            entityName={`${titles[currentKind].toLowerCase()} records`}
            onPrevPage={() => setPage(p => Math.max(0, p - 1))}
            onNextPage={() => setPage(p => Math.min(maxPage, p + 1))}
          />
        </>
      )}

      {/* Choosing Department Dialog */}
      {choosingDepartment && (
        <dialog ref={departmentDialog} className="vc-academic-dialog" aria-label="Select department offering" onCancel={() => setChoosingDepartment('')}>
          <header>
            <h2>Select {deptName(choosingDepartment)}</h2>
            <button type="button" aria-label="Close department selection" onClick={() => setChoosingDepartment('')}>
              <X size={18} />
            </button>
          </header>
          {data.department.some(d => d.department_code === choosingDepartment) ? (
            <label className="vc-academic-form vc-academic-wide">
              Batch / Degree
              <GDSelect
                ariaLabel="Selected department batch and degree"
                placeholder="Select batch and degree"
                value={departmentChoice}
                onChange={setDepartmentChoice}
                options={[
                  { value: '', label: 'Select batch and degree' },
                  ...data.department.filter(d => d.department_code === choosingDepartment).map(d => {
                    const g = data.degree.find(g => g.id === d.batch_degree_id);
                    return {
                      value: d.id,
                      label: `${data.batch.find(b => b.id === g?.batch_id)?.label} · ${g ? programName(g.program_code) : ''}`,
                    };
                  }),
                ]}
              />
            </label>
          ) : (
            <p>Link this department to a batch and degree before configuring its semesters.</p>
          )}
          <footer>
            <button type="button" onClick={() => setChoosingDepartment('')}>Cancel</button>
            {data.department.some(d => d.department_code === choosingDepartment) ? (
              <button className="vc-academic-primary" disabled={!departmentChoice} onClick={() => useDepartment(departmentChoice)}>Use Department</button>
            ) : (
              <button
                className="vc-academic-primary"
                onClick={() => {
                  const c = choosingDepartment, linked = degree ? [degree.program_code] : [];
                  setChoosingDepartment('');
                  open('department');
                  setCreateDepartment(false);
                  setLinkDepartmentCode(c);
                  setCode(c);
                  setDepartmentPrograms(linked.length ? linked : degree ? [degree.program_code] : []);
                  setDepartmentProgram(linked[0] || degree?.program_code || '');
                }}
              >
                Link to Batch &amp; Degree
              </button>
            )}
          </footer>
        </dialog>
      )}

      {/* Dialog for Add / Edit / Remove */}
      {(editor || remove) && (
        <dialog
          ref={dialog}
          className="vc-academic-dialog"
          aria-label={remove?.allSections ? 'Remove all sections' : `${remove ? 'Delete' : editor?.row ? 'Edit' : 'Add'} ${titles[(editor || remove)!.kind]}`}
          onCancel={e => { e.preventDefault(); close(); }}
        >
          <header>
            <h2>{remove?.allSections ? 'Remove all sections' : `${remove ? 'Delete' : editor?.row ? 'Edit' : 'Add'} ${titles[(editor || remove)!.kind]}`}</h2>
            <button aria-label="Close dialog" disabled={busy} onClick={close}>
              <X size={18} />
            </button>
          </header>
          {editor ? (
            <form key={editor.kind + ':' + (editor.row?.id || version)} onSubmit={save}>
              <fieldset className="vc-academic-form" disabled={busy}>
                {editor.kind === 'batch' && (
                  <>
                    <label className="vc-academic-wide">
                      Batch Year
                      <input
                        name="label"
                        aria-label="Batch Year"
                        required
                        maxLength={120}
                        defaultValue={editor.row && 'label' in editor.row ? editor.row.label : ''}
                        placeholder="e.g. 2026 or 2026-2027"
                      />
                    </label>
                    <label>
                      Start Year
                      <input
                        name="entry_year"
                        aria-label="Start Year"
                        type="number"
                        required
                        min={1900}
                        max={2200}
                        defaultValue={editor.row && 'entry_year' in editor.row ? editor.row.entry_year : new Date().getFullYear()}
                      />
                    </label>
                    <label>
                      End Year
                      <input
                        name="end_year"
                        aria-label="End Year"
                        type="number"
                        required
                        min={1901}
                        max={2208}
                        defaultValue={editor.row && 'end_year' in editor.row ? editor.row.end_year : new Date().getFullYear() + 4}
                      />
                    </label>
                    <p className="vc-academic-field-hint vc-academic-wide">
                      Enter a start year or a matching year range. The list always displays Start Year-End Year. Add its degrees in Step 3.
                    </p>
                  </>
                )}
                {editor.kind === 'degree' && (
                  <>
                    {editor.row && 'catalog_department_code' in editor.row && editor.row.catalog_department_code && (
                      <label className="vc-academic-wide">
                        Department
                        <input aria-label="Linked Department" readOnly value={deptName(editor.row.catalog_department_code)} />
                      </label>
                    )}
                    {!editor.row && (
                      <label className="vc-academic-wide">
                        Batch Year
                        <GDSelect
                          name="batch_id"
                          ariaLabel="Degree batch year"
                          placeholder="Select batch year"
                          defaultValue={batch?.id || ''}
                          options={[
                            { value: '', label: 'Select batch year' },
                            ...data.batch.map(b => ({ value: b.id, label: batchRange(b) })),
                          ]}
                        />
                      </label>
                    )}
                    <label className="vc-academic-wide">
                      Degree
                      <GDSelect
                        ariaLabel="Degree catalog choice"
                        placeholder="Select an existing degree (optional)"
                        value={chosenProgram?.code || ''}
                        disabled={!!editor.row}
                        onChange={v => { setCode(v); setError(''); }}
                        options={[
                          { value: '', label: 'Select an existing degree (optional)' },
                          ...programs.filter(p => p.is_active || p.code === code).map(p => ({ value: p.code, label: programName(p.code) })),
                        ]}
                      />
                    </label>
                    <label>
                      Degree Code
                      <input aria-label="Degree Code" required value={code} readOnly={!!editor.row} onChange={e => setCode(e.target.value)} maxLength={40} />
                    </label>
                    <label>
                      Degree Name
                      <input key={code + 'name'} aria-label="Degree Name" name="display_name" required defaultValue={chosenProgram?.display_name || ''} maxLength={120} />
                    </label>
                    <label>
                      Total Semesters
                      <input
                        key={code + 'sem'}
                        aria-label="Total Semesters"
                        name="total_semesters"
                        type="number"
                        required
                        min={1}
                        max={16}
                        step={1}
                        defaultValue={editor.row && 'program_code' in editor.row ? editor.row.total_semesters || chosenProgram?.total_semesters || 8 : chosenProgram?.total_semesters || 8}
                      />
                    </label>
                    <label>
                      Total Sections
                      <input
                        key={code + 'sections'}
                        aria-label="Total Sections"
                        name="total_sections"
                        type="number"
                        required
                        min={1}
                        max={1000}
                        step={1}
                        defaultValue={editor.row && 'program_code' in editor.row ? editor.row.total_sections ?? '' : ''}
                      />
                    </label>
                    <p className="vc-academic-field-hint vc-academic-wide">
                      Total Sections applies only to this batch year and degree. It creates sections A, B, C and so on for each of its departments. Manage section names in Department &amp; Sections.
                    </p>
                  </>
                )}
                {editor.kind === 'department' && (
                  <>
                    {editor.row && (
                      <label className="vc-academic-wide">
                        Batch Year
                        <input aria-label="Department offering batch year" readOnly value={batch ? batchRange(batch) : ''} />
                      </label>
                    )}
                    {!editor.row && (
                      <label className="vc-academic-wide">
                        Batch Year
                        <GDSelect
                          ariaLabel="Department batch year"
                          placeholder="Select batch year"
                          value={batch?.id || ''}
                          onChange={v => choose('batchYear', v)}
                          options={[
                            { value: '', label: 'Select batch year' },
                            ...data.batch.map(b => ({ value: b.id, label: batchRange(b) })),
                          ]}
                        />
                      </label>
                    )}
                    <fieldset className="vc-academic-degree-choices vc-academic-wide">
                      <legend>Degree <span>(select one or more)</span></legend>
                      {programs
                        .filter(p => degreeChoices.some(g => g.program_code === p.code && (g.is_active !== false || departmentPrograms.includes(p.code))) && (p.is_active || departmentPrograms.includes(p.code)))
                        .map(p => (
                          <label key={p.code}>
                            <input
                              type="checkbox"
                              aria-label={programName(p.code)}
                              checked={departmentPrograms.includes(p.code)}
                              onChange={e => {
                                const next = e.target.checked ? [...departmentPrograms, p.code] : departmentPrograms.filter(c => c !== p.code);
                                setDepartmentPrograms(next);
                                setDepartmentProgram(next[0] || '');
                                if (!editor.row && !createDepartment) setCode('');
                              }}
                            />
                            <span>{shortProgram(p.code)}</span>
                          </label>
                        ))}
                    </fieldset>
                    {!editor.row && !degreeChoices.some(g => g.is_active !== false) && (
                      <p className="vc-academic-field-hint vc-academic-wide">
                        {batch ? 'No degrees configured for this batch year. Add a degree in the Degree step first.' : 'Select a batch year to see its degrees.'}
                      </p>
                    )}
                    {!editor.row && (
                      <div className="vc-academic-wide">
                        <button
                          type="button"
                          className="vc-academic-primary"
                          aria-expanded={createDepartment}
                          onClick={() => {
                            setCreateDepartment(!createDepartment);
                            setCode('');
                            setError('');
                            if (!createDepartment) requestAnimationFrame(() => dialog.current?.querySelector<HTMLInputElement>('[aria-label="Branch Code"]')?.focus());
                          }}
                        >
                          {createDepartment ? 'Select Existing Department' : <><Plus size={16} />Add New Department</>}
                        </button>
                      </div>
                    )}
                    {!editor.row && !createDepartment && (
                      <label className="vc-academic-wide">
                        Department
                        <GDSelect
                          ariaLabel="Department catalog choice"
                          placeholder="Select existing department"
                          disabled={!departmentPrograms.length}
                          value={code}
                          onChange={v => { setCode(v); setError(''); }}
                          options={[
                            { value: '', label: 'Select existing department' },
                            ...departments
                              .filter(d => d.is_active && (d.code === linkDepartmentCode || departmentPrograms.some(p => d.program_codes.includes(p))))
                              .map(d => ({ value: d.code, label: `${d.display_name} (${d.code})` })),
                          ]}
                        />
                      </label>
                    )}
                    {!editor.row && createDepartment && (
                      <p className="vc-academic-field-hint vc-academic-wide" role="status">
                        New department — enter its branch code and name, then save it for the selected batch year and degrees.
                      </p>
                    )}
                    {(editor.row || createDepartment) && (
                      <>
                        <label>
                          Branch Code
                          <input aria-label="Branch Code" required pattern="[A-Za-z0-9_-]+" maxLength={40} value={code} onChange={e => setCode(e.target.value.toUpperCase())} />
                        </label>
                        <label>
                          Department Name
                          <input
                            key={editor.row?.id || 'new-department-name'}
                            aria-label="Department Name"
                            name="display_name"
                            required
                            maxLength={120}
                            defaultValue={(editor.row && 'department_code' in editor.row ? departments.find(d => d.code === (editor.row as Department).department_code) : undefined)?.display_name || ''}
                          />
                        </label>
                      </>
                    )}
                    {!editor.row?.id.startsWith('catalog-department:') && (!!editor.row || createDepartment || !!code) && (!!editor.row || departmentPrograms.length < 2) && (
                      <label className="vc-academic-wide">
                        Total Semesters for this Department
                        <input
                          key={editor.row?.id || departmentProgram}
                          name="total_semesters"
                          aria-label="Department Total Semesters"
                          type="number"
                          min={1}
                          max={16}
                          required
                          defaultValue={
                            editor.row && 'total_semesters' in editor.row
                              ? editor.row.total_semesters
                              : data.degree.find(g => g.batch_id === batchId && g.program_code === (departmentProgram || degree?.program_code))?.total_semesters ||
                                programs.find(p => p.code === (departmentProgram || degree?.program_code))?.total_semesters || 8
                          }
                        />
                      </label>
                    )}
                  </>
                )}
                {editor.kind === 'semester' && (
                  <>
                    <label className="vc-academic-wide">
                      Batch Year
                      <GDSelect
                        ariaLabel="Semester batch year"
                        placeholder="Select batch year"
                        disabled={!!editor.row}
                        value={batch?.id || ''}
                        onChange={v => choose('batchYear', v)}
                        options={[
                          { value: '', label: 'Select batch year' },
                          ...data.batch.map(b => ({ value: b.id, label: batchRange(b) })),
                        ]}
                      />
                    </label>
                    <label className="vc-academic-wide">
                      Degree
                      <GDSelect
                        ariaLabel="Semester degree"
                        placeholder="Select degree"
                        disabled={!!editor.row || !batch}
                        value={degree?.id || ''}
                        onChange={v => choose('batchDegree', v)}
                        options={[
                          { value: '', label: 'Select degree' },
                          ...degreeChoices.map(g => ({ value: g.id, label: programName(g.program_code) })),
                        ]}
                      />
                    </label>
                    <label className="vc-academic-wide">
                      Department
                      <GDSelect
                        ariaLabel="Semester department"
                        placeholder="Select department"
                        disabled={!!editor.row || !degree}
                        value={department?.id || ''}
                        onChange={v => choose('batchDepartment', v)}
                        options={[
                          { value: '', label: 'Select department' },
                          ...deptChoices.map(d => ({ value: d.id, label: `${deptName(d.department_code)} (${d.total_semesters} semesters)` })),
                        ]}
                      />
                    </label>
                    <label className="vc-academic-wide">
                      Semester Number
                      <input aria-label="Semester Number" name="number" type="number" min={1} max={department?.total_semesters || 16} required readOnly={!!editor.row} defaultValue={editor.row && 'number' in editor.row ? editor.row.number : undefined} />
                    </label>
                    <label>
                      Start Date
                      <input aria-label="Start Date" name="starts_on" type="date" required defaultValue={editor.row && 'starts_on' in editor.row ? editor.row.starts_on : ''} />
                    </label>
                    <label>
                      End Date
                      <input aria-label="End Date" name="ends_on" type="date" required defaultValue={editor.row && 'ends_on' in editor.row ? editor.row.ends_on : ''} />
                    </label>
                    <p className="vc-academic-field-hint vc-academic-wide">
                      Semester 1–{department?.total_semesters} for {department ? deptName(department.department_code) : ''} · {degree ? programName(degree.program_code) : ''} · {batch?.label}
                    </p>
                  </>
                )}
                {editor.kind === 'section' && (
                  <>
                    <label className="vc-academic-wide">
                      Department
                      <input aria-label="Section department" readOnly value={deptName(sectionCode)} />
                    </label>
                    <label className="vc-academic-wide">
                      Batch / Degree
                      <GDSelect
                        name="section_department_id"
                        ariaLabel="Section batch and degree"
                        placeholder="Select batch and degree"
                        disabled={!!editor.row}
                        defaultValue={editor.row && 'department_id' in editor.row ? editor.row.department_id : sectionParents[0]?.id || ''}
                        options={sectionParents.map(d => {
                          const off = data.degree.find(g => g.id === d.batch_degree_id);
                          return {
                            value: d.id,
                            label: `${data.batch.find(b => b.id === off?.batch_id)?.label} · ${off ? programName(off.program_code) : ''}`,
                          };
                        })}
                      />
                    </label>
                    <label className="vc-academic-wide">
                      Section Name
                      <input aria-label="Section Name" name="label" required maxLength={120} defaultValue={editor.row && 'name' in editor.row ? editor.row.name : ''} />
                    </label>
                  </>
                )}
                {(editor.kind === 'batch' || editor.kind === 'semester' || (editor.kind === 'degree' && !!editor.row) || (editor.kind === 'department' && !!editor.row)) && (
                  <label className="vc-academic-wide">
                    Status
                    <GDSelect
                      name="status"
                      ariaLabel="Status"
                      placeholder="Select status"
                      defaultValue={editor.row && !active(editor.row) ? 'inactive' : 'active'}
                      options={[
                        { value: 'active', label: 'Active' },
                        { value: 'inactive', label: 'Inactive' },
                      ]}
                    />
                  </label>
                )}
                {editor.kind === 'department' && editor.row && (
                  <p className="vc-academic-field-hint vc-academic-wide">
                    Degree links apply only to this batch year. Removing a link also removes its unused semesters and sections. Links with student records cannot be removed.
                  </p>
                )}
              </fieldset>
              {error && <p role="alert" className="vc-academic-error">{error}</p>}
              <footer>
                {editor.kind === 'semester' && editor.row && (
                  <button type="button" className="vc-academic-danger vc-semester-remove" disabled={busy} onClick={() => { setRemove({ kind: 'semester', row: editor.row! }); setEditor(null); }}>
                    Delete Semester
                  </button>
                )}
                <button type="button" onClick={close} disabled={busy}>Cancel</button>
                {editor.kind === 'semester' && !editor.row && (
                  <button disabled={busy} type="submit" name="saveAction" value="add-another" className="vc-academic-secondary">
                    Save and add new
                  </button>
                )}
                <button disabled={busy} type="submit" className="vc-academic-primary">
                  {busy ? 'Saving…' : `Save ${titles[editor.kind]}`}
                </button>
              </footer>
            </form>
          ) : (
            <>
              <p>
                {remove?.allSections
                  ? `Remove all ${remove.sectionIds?.length} sections from ${name(remove.row)}? Only this department's selected batch and degree are affected. Reassign students from these sections first.`
                  : `Remove ${name(remove!.row)} from this academic structure? Records with linked children or students cannot be removed. The shared catalog is retained.`}
              </p>
              {error && <p role="alert" className="vc-academic-error">{error}</p>}
              <footer>
                <button disabled={busy} onClick={close}>Cancel</button>
                <button
                  disabled={busy}
                  className="vc-academic-danger"
                  onClick={() =>
                    void mutate({
                      action: remove!.allSections ? 'delete_sections' : 'delete',
                      kind: remove!.kind,
                      key: remove!.row.id,
                      expected_updated_at: remove!.row.updated_at,
                      ...(remove!.allSections ? { expected_section_ids: remove!.sectionIds } : {}),
                    })
                  }
                >
                  {remove!.allSections ? 'Remove all sections' : 'Delete'}
                </button>
              </footer>
            </>
          )}
        </dialog>
      )}
      {importing && <StudentImportDialog structure={data} onClose={() => setImporting(false)} />}
       </WizardTableCard>
  );
}
