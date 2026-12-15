type Row = Record<string,unknown>;
const obj=(value:unknown):Row=>value && typeof value==='object' && !Array.isArray(value)?value as Row:{};
const number=(v:unknown)=>typeof v==='number' && Number.isFinite(v) && v>=0?v:undefined;
const text=(v:unknown)=>typeof v==='string'?v.trim().slice(0,140):'';
const health:Record<string,string>={Healthy:'Correcto',Warning:'Advertencia',Unhealthy:'Error',Unknown:'Desconocido'};

function disk(row:Row,source:string,date:string) {
  const nvme=obj(row.nvme_smart_health_information_log);
  const smart=obj(row.smart_status).passed;
  const model=text(row.model)||text(row.model_name)||text(obj(row.device).name);
  if (!model) throw Error('El informe no identifica el modelo o dispositivo.');
  const size=number(row.size)??number(obj(row.user_capacity).bytes);
  const wear=number(row.wear)??number(nvme.percentage_used);
  const status=text(row.health);
  const warnings=number(nvme.critical_warning);
  const state=warnings?'Alerta NVMe':smart===false?'Error SMART':smart===true?'SMART correcto':
    Object.hasOwn(health,status)?health[status]:'Sin diagnóstico';
  const attributes=obj(row.ata_smart_attributes).table;
  return {
    model,source,date,state,size,wear,id:text(row.id)||text(obj(row.device).name),
    media:text(row.media)|| (row.rotation_rate===0?'SSD':number(row.rotation_rate)?'HDD':''),
    bus:text(row.bus)||text(obj(row.device).protocol),firmware:text(row.firmware)||text(row.firmware_version),
    temperature:number(row.temperature)??number(obj(row.temperature).current)??number(nvme.temperature),
    hours:number(row.hours)??number(obj(row.power_on_time).hours)??number(nvme.power_on_hours),
    cycles:number(row.power_cycle_count)??number(nvme.power_cycles),
    readErrors:number(row.readErrors),writeErrors:number(row.writeErrors),mediaErrors:number(nvme.media_errors),
    attributes:Array.isArray(attributes)?attributes.slice(0,256).map(item=>{
      const a=obj(item);
      return {id:number(a.id),name:text(a.name),value:number(a.value),threshold:number(a.thresh),raw:number(obj(a.raw).value)};
    }):[],
  };
}
export type DiskInfo=ReturnType<typeof disk>;
export function parseDisks(input:string):DiskInfo[] {
  const data=obj(JSON.parse(input.replace(/^\uFEFF/,'')));
  if (data.version===1 && Array.isArray(data.disks) && data.disks.length && data.disks.length<=128) {
    return data.disks.map(item=>disk(obj(item),'Windows',text(data.captured)));
  }
  if (data.smartctl && (data.model_name || data.device)) {
    return [disk(data,'smartctl',text(obj(data.local_time).asctime))];
  }
  throw Error('Usa un informe de VELYXORA para Windows o JSON de smartctl.');
}
