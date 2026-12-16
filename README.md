# NocturnaTV — streaming propio (GitHub Pages)

Frontend estático (HTML/CSS/JS) con reproductor HTML5 propio, catálogo en `videos.json`, favoritos, historial, recomendaciones y posición guardada (todo en `localStorage`). Sin iframes ni reproductores externos.

## Arquitectura
- **Frontend**: este repositorio → GitHub Pages.
- **Videos**: almacenamiento aparte (Cloudflare R2, Backblaze B2, Bunny Storage, S3…). Nunca en el repo.
- **Catálogo**: `videos.json` (metadatos + URL de cada archivo).

## Subir a GitHub
1. Crea un repositorio nuevo en github.com (p. ej. `nocturnatv`).
2. Sube los 5 archivos (botón *Add file → Upload files*) o por terminal:
   ```
   git init && git add . && git commit -m "NocturnaTV"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/nocturnatv.git
   git push -u origin main
   ```

## Publicar con GitHub Pages
*Settings → Pages → Source: Deploy from a branch → Branch `main` / carpeta `/ (root)` → Save.*
En 1–2 minutos estará en `https://TU_USUARIO.github.io/nocturnatv/`. (Los repos gratis requieren que sea público.)

## Agregar videos
1. Sube tu archivo `.mp4` (H.264/AAC) o `.webm` al almacenamiento y obtén una URL directa y pública.
2. Activa en el bucket: **CORS** (`GET`, `HEAD`, origen de tu sitio) y soporte de **Range requests** (permite avanzar y ahorrar datos).
3. Añade un bloque a `videos.json`:
   ```json
   {"id":"mi-video-1","title":"Título","description":"Texto","category":"Mi categoría",
    "duration":754,"thumb":"https://.../mi-miniatura.jpg","src":"https://.../mi-video.mp4"}
   ```
   `id` debe ser único; `duration` en segundos. Si todos tus archivos están en el mismo servidor, pon su URL base en `"mediaBase"` y usa rutas relativas en `src`/`thumb`.
4. Haz commit; la web se actualiza sola.

Consejo para bajo consumo: comprime a 720p/H.264 con `ffmpeg -i in.mov -vf scale=-2:720 -c:v libx264 -crf 24 -movflags +faststart -c:a aac out.mp4` (`faststart` permite empezar a reproducir antes).

## Contenido para adultos: responsabilidad
- Usa solo material propio o con licencia, con consentimiento documentado de todas las personas que aparecen, todas mayores de edad.
- `index.html` incluye la etiqueta `RTA` y `rating: adult` para que los controles parentales y filtros puedan bloquear el sitio. No las quites.
- La pantalla "Tengo 18 años o más" es solo una autodeclaración. Muchas jurisdicciones exigen verificación de edad real para contenido explícito; si publicas ese material, añádela con un proveedor y consulta la ley de tu país.
- El demo usa cortometrajes abiertos de Blender (Creative Commons), aptos para todo público.
