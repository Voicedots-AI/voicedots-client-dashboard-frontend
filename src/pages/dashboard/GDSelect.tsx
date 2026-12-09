import {useState} from 'react';

export type GDSelectOption={value:string;label:string;sub?:string;badge?:string;avatar?:string};

type GDSelectProps={
 id?:string;
 name?:string;
 value?:string;
 defaultValue?:string;
 placeholder:string;
 options:GDSelectOption[];
 disabled?:boolean;
 ariaLabel?:string;
 emptyText?:string;
 variant?:'combo'|'field';
 className?:string;
 onChange?:(value:string)=>void;
};

/** Native select with the same props as the vcampus dropdown, so ported screens work unchanged. */
export default function GDSelect({id,name,value,defaultValue,placeholder,options,disabled=false,ariaLabel,emptyText='No options available',className='',onChange}:GDSelectProps){
 const [uncontrolled,setUncontrolled]=useState(defaultValue??'');
 const current=value!==undefined?value:uncontrolled;
 return <select
  id={id}
  name={name}
  aria-label={ariaLabel}
  disabled={disabled}
  value={current}
  onChange={event=>{setUncontrolled(event.target.value);onChange?.(event.target.value);}}
  className={`block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${className}`}
 >
  <option value="">{options.length?placeholder:emptyText}</option>
  {options.map(option=><option key={option.value} value={option.value}>{option.label}{option.sub?` · ${option.sub}`:''}</option>)}
 </select>;
}
