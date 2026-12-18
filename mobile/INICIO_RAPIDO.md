# Inicio rápido — Ruta Compartida

La app móvil necesita el backend de este mismo proyecto. Para evitar mezclar la URL de Render con la API local, iniciá todo desde la raíz:

```bash
cd ruta-compartida-para-migrar
./preparar_entorno.sh
./iniciar_todo.sh
```

Abrí el QR con **Ruta Compartida Development Client** en el iPhone. El teléfono y la Mac deben estar conectados a la misma Wi-Fi. El script detecta la IP LAN de la Mac y apunta la app a la API local del puerto 8102.

No uses `npx expo start` como único paso: eso inicia Metro, pero no la API ni el worker. Tampoco uses Expo Go para Google Sign-In; el módulo de Google requiere el Development Client nativo.

## Mantener las cuentas existentes

Antes de ejecutar `./preparar_entorno.sh`, copiá a la raíz de este proyecto el `.env` completo que estaba en la raíz del proyecto anterior. No copies `backend/.env` ni `mobile/.env.local`. Conservá las claves originales y dejá `EXPO_PUBLIC_API_BASE_URL=` vacío: el lanzador configura automáticamente la IP local de la Mac. Así la API local puede conectarse a la misma base Supabase y leer los datos cifrados existentes.

Sin ese archivo se crea una SQLite local vacía y no aparecen las cuentas de Supabase. No ejecutes el seed contra una base real/remota.

Comprobá la API con:

```bash
curl -i http://127.0.0.1:8102/mobile/health
```
