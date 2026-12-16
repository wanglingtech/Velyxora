export const families = ['Estructurales', 'De comportamiento'];
function model(name: string, shapes: string, links: string, sample: string) {
  return {name, shapes: shapes.split(' '), links: links.split(' '), sample};
}
const flow = 'inicio acción decisión barra fin';
export const models = [
  model('Clases','clase interfaz abstracta','asociación herencia composición agregación implementación dependencia',
`clase cliente 40 60 | Cliente | - nombre: String | + comprar()
clase pedido 380 60 | Pedido | - fecha: Date | + total(): Decimal
clase linea 380 300 | Línea | - unidades: Int | + importe()
clase vip 40 300 | ClienteVIP | - nivel: Int | + descuento()
cliente asociación pedido | 1 compra 0..*
pedido composición linea | 1..*
vip herencia cliente`),
  model('Objetos','objeto','enlace',
`objeto ana 40 100 | ana : Cliente | nombre = Ana | activo = true
objeto p 390 100 | p42 : Pedido | total = 45 | pagado = false
ana enlace p | compra`),
  model('Componentes','componente interfaz','dependencia implementación',
`componente web 40 90 | Tienda
interfaz api 350 90 | IPedidos | + crear()
componente servicio 660 90 | Pedidos
web dependencia api | requiere
servicio implementación api`),
  model('Estructura compuesta','estructura parte puerto','conector delegación',
`estructura s 40 40 | Procesador de pagos
parte a 90 165 | filtro : Validador
parte b 425 165 | caja : Cobro
puerto p 29 185 | entrada
p delegación a
a conector b | aprobado`),
  model('Despliegue','nodo dispositivo artefacto','comunicación despliegue',
`dispositivo d 50 90 | Móvil | Android
nodo n 400 90 | Servidor | Linux
artefacto a 400 300 | pedidos.jar
d comunicación n | HTTPS
a despliegue n`),
  model('Paquetes','paquete','dependencia importación acceso',
`paquete ui 50 70 | Presentación | Vistas
paquete app 390 70 | Aplicación | Servicios
paquete core 390 290 | Dominio | Entidades
ui importación app
app dependencia core`),
  model('Perfiles','estereotipo metaclase','extensión herencia',
`estereotipo e 50 100 | Entidad | tabla: String | cache: Boolean
metaclase c 410 100 | Class
e extensión c`),
  model('Casos de uso','actor caso sistema','asociación incluye extiende herencia',
`sistema s 260 50 | Tienda
actor u 25 165 | Cliente
caso a 310 165 | Comprar
caso b 635 165 | Pagar
u asociación a
a incluye b`),
  model('Actividades',flow,'flujo',
`inicio i 110 40
acción a 35 145 | Validar
decisión d 320 145 | ¿Válido?
barra f 620 175
acción b 480 320 | Guardar
acción c 770 320 | Notificar
barra j 620 475
fin z 695 560
i flujo a
a flujo d
d flujo a | [no]
d flujo f | [sí]
f flujo b
f flujo c
b flujo j
c flujo j
j flujo z`),
  model('Máquina de estados','inicio estado decisión fin','transición',
`inicio i 40 110
estado a 175 90 | Pendiente
estado b 510 90 | Pagado | entry / emitir recibo
fin z 825 110
i transición a
a transición b | pagar [saldo > 0]
b transición z | entregar`),
  model('Secuencia','participante','llamada respuesta asíncrono',
`participante u 40 40 | Usuario
participante w 350 40 | Web
participante a 660 40 | API
u llamada w | Acceder
w llamada a | validar()
a respuesta w | token
w respuesta u | Inicio`),
  model('Comunicación','objeto','mensaje respuesta',
`objeto u 50 60 | cliente : Web
objeto w 435 60 | api : Servicio
objeto db 435 300 | datos : Repositorio
u mensaje w | consultar()
w mensaje db | buscar()
db respuesta w | resultado`),
  model('Descripción general de la interacción',`${flow} interacción`,'flujo',
`inicio i 50 100
interacción a 175 80 | Identificación
decisión d 490 80 | ¿Autorizado?
interacción b 800 80 | Compra
fin z 565 310
i flujo a
a flujo d
d flujo b | [sí]
d flujo z | [no]
b flujo z`),
  model('Tiempos (sincronización)','señal','',
`señal a 40 40 | Sensor | 0:Reposo | 5:Activo | 12:Reposo
señal b 40 240 | Alarma | 0:Apagada | 7:Encendida | 14:Apagada`),
];

export type Item = {id:string; kind:string; x:number; y:number; label:string; fields:string[]; row:number};
export type Link = {from:string; to:string; kind:string; label:string; row:number};
export const itemLine = (n:Item) => [`${n.kind} ${n.id} ${n.x} ${n.y}`,n.label,...n.fields].join(' | ');
export const linkLine = (e:Link) => `${e.from} ${e.kind} ${e.to} | ${e.label}`;
export const stamps = (item:Item) => item.fields.map(field => {
  const [time,...rest] = field.split(':');
  return {time:Number(time),state:rest.join(':').trim()};
});

export function parseUml(index:number, source:string) {
  const spec = models[index];
  const items:Item[] = [], links:Link[] = [];
  const issues:{line:number;message:string;severity:'error'}[] = [];
  const fail = (row:number,message:string) => {
    if (issues.length < 50) issues.push({line:row+1,message,severity:'error'});
  };
  const ids = new Set<string>();
  const rows = source.split(/\r?\n/);
  if (source.length>100000 || rows.length>500) fail(0,'Máximo 500 líneas y 100 000 caracteres.');
  else rows.forEach((raw,row)=>{
    if (!raw.trim() || raw.trimStart().startsWith('#')) return;
    const [head,label='',...fields] = raw.split('|').map(s=>s.trim());
    const [kind,id,sx,sy,...extra] = head.split(/\s+/);
    if (label.length>100 || fields.some(f=>f.length>100) || fields.length>16) return fail(row,'Máximo 16 detalles y 100 caracteres por campo.');
    if (id && spec.links.includes(id) && sx && !sy && !fields.length) {
      links.push({from:kind,kind:id,to:sx,label,row});
      return;
    }
    if (!spec.shapes.includes(kind)) return fail(row,`«${kind}»: usa ${spec.shapes.join(', ')} o una relación válida.`);
    if (!id || !/^[\p{L}_][\p{L}\d_-]{0,39}$/u.test(id) || ids.has(id)) return fail(row,`Identificador «${id??''}» ausente, repetido o inválido. Usa una palabra única.`);
    const x=Number(sx),y=Number(sy);
    if (extra.length || ![x,y].every(v=>Number.isInteger(v)&&v>=0&&v<=5000)) return fail(row,'Indica X e Y entre 0 y 5000. Ejemplo: '+kind+' '+id+' 50 80 | Nombre');
    const item={kind,id,x,y,label,fields,row};
    if (kind==='señal') {
      const points=stamps(item);
      if (!points.length || points.some((p,i)=>!p.state || !/^\d+(\.\d+)?:/.test(fields[i]) || p.time>100000 || (i>0 && p.time<=points[i-1].time))) {
        return fail(row,'Usa tiempos crecientes en ms: 0:Reposo | 5:Activo | 10:Reposo.');
      }
    }
    ids.add(id);
    items.push(item);
  });
  for (const e of links) {
    for (const id of [e.from,e.to]) if (!ids.has(id)) fail(e.row,`«${id}» no existe. Define el elemento o corrige su identificador.`);
  }
  return {items,links,issues,rows};
}
