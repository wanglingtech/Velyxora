# Redes y almacenamiento — guía de uso

## Salud de discos

En `/tools/storage-test`, **Abrir informes JSON** acepta hasta 32 archivos
de 2 MiB cada uno. Cambia entre todos los discos y una unidad concreta.
La fecha corresponde a la captura, no al instante de abrir la página.

1. Windows: descarga [velyxora-disks.ps1](../../frontend/public/downloads/windows/velyxora-disks.ps1)
   y revisa su contenido. En PowerShell, desde esa carpeta, ejecuta
   `.\velyxora-disks.ps1`. Genera un JSON nuevo junto al lector. No consulta
   números de serie ni transmite información.
2. Para actualizarlo usa `.\velyxora-disks.ps1 -Watch`. En navegadores con
   selector persistente pulsa **Seguir archivo actualizado** y elige ese JSON.
   Se vuelve a leer cada 10 s; el lector actualiza cada 30 s. Detén ambos
   procesos por separado con **Detener seguimiento** y Ctrl+C en PowerShell.
   Si no aparece el selector, vuelve a importar el archivo.
3. Alternativa con smartmontools en Windows, Linux o macOS: identifica el
   dispositivo con `smartctl --scan` y genera un JSON en UTF-8 por unidad
   con `smartctl -a -j /dev/sda > disco.json`, cambiando la ruta. En Windows
   PowerShell 5 usa `smartctl -a -j /dev/sda | Out-File -Encoding utf8 disco.json`.
   El informe original puede contener identificadores privados.

`Healthy` es el estado del sistema operativo, no un porcentaje SMART. Los
controladores, permisos y cajas USB pueden ocultar temperatura, horas, ciclos
o desgaste. El desgaste NVMe puede superar el 100 %. Los valores brutos ATA
dependen del fabricante. La prueba OPFS de 1 MiB mide otra cosa: escritura y
lectura del navegador, sin identificar el disco físico.

## Redes

- `/tools/network-check`: pide al sitio recursos reales sin caché. La latencia
  incluye HTTP y la descarga mide una muestra corta. DNS e IP requieren
  acceso a Cloudflare. El perfil «4G» no identifica la interfaz física.
- `/tools/wifi-info`: en Windows pega `netsh wlan show interfaces` o
  `netsh wlan show networks`. El navegador no controla la antena. Para ver
  equipos del router usa su CSV con cabeceras, no la lista de SSID.
- `/tools/bluetooth-check`: selecciona un dispositivo BLE compatible con
  Web Bluetooth desde HTTPS. Solo se leen batería, modelo, fabricante y
  firmware cuando el dispositivo los expone. No enumera Bluetooth clásico.
- `/tools/local-share`: abre en ambos equipos. Emisor → oferta → receptor →
  respuesta → emisor. Compara las huellas y acepta los archivos. No hay
  retransmisor; el aislamiento de clientes, permisos de LAN o una VPN
  pueden impedir el enlace incluso si ambos equipos tienen Internet.

## Validación física pendiente (post-fases)

El código ya expone lectores, informes y comprobaciones, pero la validación con
hardware real sigue pendiente. Hasta completarla, la interfaz debe describir
límites y no prometer detección automática.

| Área | Qué falta validar | Criterio de aceptación |
|---|---|---|
| SMART/NVMe/SATA/USB | Ejecutar `velyxora-disks.ps1` y `smartctl -a -j` en al menos un SSD SATA, un NVMe y una caja USB | Temperatura, horas, ciclos y desgaste aparecen cuando el controlador los expone; el informe declara `null` en lugar de inventar valores |
| Escáneres | Bridge local con WIA/TWAIN (Windows) o SANE (Linux), ADF, dúplex y DPI | El usuario elige dispositivo y opciones; cancelar libera el escáner; los errores de controlador se muestran sin bloquear la app |
| Impresoras | IPP/IPPS y cola del sistema; tamaños A4/A5/carta | Vista previa, número de copias y estado de la cola; sin acceso directo a la red desde el navegador |
| Bluetooth | Dispositivo BLE real que exponga batería/modelo/firmware | Lectura correcta tras gesto del usuario; desconexión y reconexión controladas; Bluetooth clásico sigue fuera de alcance |
| Wi-Fi y LAN | `netsh wlan` en Windows y CSV del router | SSID y equipos solo desde datos aportados por el usuario; sin enumeración nativa desde el navegador |
| Almacenamiento web | OPFS de 1 MiB en Chrome, Edge y Firefox | La prueba mide escritura/lectura del navegador y no identifica el disco físico |

Reglas:

- Nada de permisos permanentes: Bluetooth, cámara y archivos se piden por gesto
  y se liberan al terminar.
- Los informes originales pueden contener identificadores privados; se procesan
  localmente y no se envían al backend.
- Un controlador que no expone un dato debe mostrarse como no disponible, nunca
  como cero.
- La validación física se documenta por modelo y sistema operativo antes de
  considerar la herramienta estable.
