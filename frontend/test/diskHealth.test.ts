import test from 'node:test';
import assert from 'node:assert/strict';
import {parseDisks} from '../src/services/diskHealth';

test('Windows conserva varios discos, diferencia ausencia de datos de cero y excluye series',()=>{
  const drives=parseDisks('\uFEFF'+JSON.stringify({version:1,disks:[
    {model:'SSD',id:'0',wear:0,health:'Healthy',serial:'oculto'},
    {model:'HDD',id:'1',temperature:null,health:'Warning'},
  ]}));
  assert.equal(drives.length,2);
  assert.equal(drives[0].wear,0);
  assert.equal(drives[1].temperature,undefined);
  assert.equal(drives[1].wear,undefined);
  assert.equal(drives[1].state,'Advertencia');
  assert.ok(!JSON.stringify(drives).includes('oculto'));
});

test('una alerta crítica NVMe tiene prioridad y el desgaste puede superar 100',()=>{
  const [disk]=parseDisks(JSON.stringify({smartctl:{},model_name:'NVMe',smart_status:{passed:true},
    nvme_smart_health_information_log:{critical_warning:1,percentage_used:103,media_errors:2}}));
  assert.equal(disk.state,'Alerta NVMe');
  assert.equal(disk.wear,103);
  assert.equal(disk.mediaErrors,2);
  assert.throws(()=>parseDisks('{}'));
});
