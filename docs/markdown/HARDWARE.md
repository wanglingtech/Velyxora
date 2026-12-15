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
