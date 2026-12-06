# Ficha de antecedentes para profesional

Sistema con panel privado, enlaces individuales de **un solo uso** y formulario por
secciones. Al enviarse genera un PDF en memoria y lo manda por correo (Resend). Las
respuestas no se guardan en disco ni en logs.

> Estado: estructura lista. Faltan marca, identidad visual, imágenes, preguntas y textos
> aprobados (ver "Pendientes"). Mientras `CONSENT.approved` sea `false`, el envío real
> está bloqueado en el servidor. La ruta `/demo` funciona con datos ficticios.

## Rutas

- `/admin`: panel (contraseña + cookie firmada HttpOnly).
- `/formulario/<token>`: formulario de la clienta.
- `/demo`: demostración con datos ficticios; no usa la API, no crea enlaces ni envía correos.

## Dónde editar (contenido separado de la lógica)

| Qué | Archivo |
| --- | --- |
| Marca, datos de la profesional, imágenes, campos del panel | `src/config/brand.ts` |
| Secciones, preguntas y opciones | `src/config/questions.ts` |
| Consentimientos, versión del texto, aviso de privacidad, aprobación | `src/config/consent.ts` |
| Colores y tipografías | `src/theme.css` |
| Maquetación | `src/styles.css` |
| Lógica de validación (navegador y servidor) | `src/lib/validate.ts` |

Tipos de pregunta: `single` (selección única), `multiple`, `text`. Cada una indica
`required`. `detail: { triggerValues, label, required }` muestra un campo de detalle
cuando la respuesta incluye alguno de los valores, y define si es obligatorio.

Imágenes: copiar a `public/` y referenciar en `BRAND.images`. Solo imágenes estáticas;
no hay videos, GIF ni fondos animados (una prueba automática lo verifica).

## Enlace de un solo uso

El enlace lleva un token firmado (HMAC con `SESSION_SECRET`) con ID aleatorio y fecha de
vencimiento (`INVITATION_TTL_DAYS`, 1-30, por defecto 7). Al enviar, el servidor valida,
reserva el ID de forma atómica en Upstash Redis / Vercel KV (solo el ID, con expiración
automática) y entonces genera y envía el PDF. Si el correo falla, la reserva se libera y
la clienta puede reintentar. En producción sin Redis configurado, no se crean enlaces.

## Variables de entorno

Ver [.env.example](./.env.example). Nunca subir `.env`. Hash de contraseña:
`npm run hash-admin-password`.

## Desarrollo

```bash
npm install
npm run dev      # frontend, /demo y /api (las funciones se ejecutan en local vía scripts/dev-api.ts; requiere variables de entorno, ver .env.example)
npm test         # pruebas (vitest)
npm run build    # tipos + build
```

## Pendientes por proporcionar

Marca y datos de la profesional; paleta y tipografías; aviso de privacidad aprobado (si corresponde);
código de país para WhatsApp; confirmar proveedor Redis y dominio de correo. El panel pide nombre,
apellido y RUT (se muestran en el PDF).
