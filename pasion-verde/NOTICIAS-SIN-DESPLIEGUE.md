# Publicación editorial sin reconstruir Netlify

El panel `/admin/` mantiene su funcionamiento: crear una noticia, añadir foto, activar «Visible en la web» y guardar. GitHub prepara las páginas públicas en la rama `editorial-published`; Netlify las sirve con caché. Inicio selecciona las tres noticias públicas más recientes por fecha. Se mantienen las páginas individuales y sus metadatos para compartir título y foto.

## Qué ahorra

Los cambios limitados a `content/noticias/` y `public/uploads/` se omiten en la construcción de Netlify. Crear, editar, retirar una noticia o subir una foto no requiere publicar de nuevo la aplicación. El procesamiento editorial usa GitHub Actions en este repositorio público.

Las peticiones, el tráfico y las funciones de Netlify siguen siendo uso medido. No se promete consumo cero. Los cambios de diseño, código, configuración y patrocinadores siguen necesitando una publicación normal. Activar esta configuración requiere una publicación inicial.

## Activación

1. Integrar este cambio en `main`.
2. Comprobar que GitHub Actions termine «Publicar noticias sin reconstruir Netlify» y cree `editorial-published`.
3. Comprobar que Netlify publique una vez la nueva configuración y que el acceso editorial siga funcionando.
4. Al guardar una noticia de prueba, comprobar que GitHub Actions publique las páginas y Netlify omita la construcción. Retirar la prueba al terminar.

Los datos pueden tardar unos minutos en aparecer por el procesamiento y la caché. Las páginas ya abiertas requieren recarga para mostrar la última publicación. Las fotos nuevas se sirven desde el repositorio y las existentes pueden tardar hasta cinco minutos en refrescarse.

## Comprobaciones locales

Desde `pasion-verde/`:

```
URL=https://pasion-verde.netlify.app CMS_REPO=pasionverdelm/pasion-verde npm run build
node --test tests/editorial.test.mjs
```

Las pruebas cubren rutas, publicaciones omitidas, páginas nuevas, bajas, imágenes, respaldo ante interrupciones, las últimas tres noticias y la publicación aislada de la rama editorial.

## Operación y recuperación

El historial original y las fotos permanecen en `main`. El generador editorial publica únicamente Inicio, Noticias, las notas visibles y la página 404. La rama generada es una salida, no se edita manualmente.

Si GitHub interrumpe una consulta, las funciones usan el último contenido disponible o el respaldo preparado en la última publicación de Netlify. Una nota retirada devuelve 404 cuando la fuente confirma su ausencia. GitHub Actions muestra el estado de cada actualización. Los cambios no se sirven antes de una generación exitosa.
