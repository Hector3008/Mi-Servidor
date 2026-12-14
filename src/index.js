import express from "express";
import { connectDB } from "./db.js";
import { services } from "./services.js";
import { createRouter as crearTobt } from "tobt";
import { createRouter as crearTopd } from "topd";
import { createRouter as crearTocr } from "tocr";
import { createRouter as cuenta } from "cuenta";
 import { crearLanding } from "./landing/index.js";
import { crearLegal } from "./legal/index.js";
import { crearTobtInfo } from "./tobt-info/index.js";
import { crearAgatasInfo } from "./agatas-info/index.js";
import { crearTopdInfo } from "./topd-info/index.js";
import { crearIconos } from "./iconos/index.js";
import { crearCorreo } from "./correo/index.js";
import { crearSolicitudes } from "./solicitudes/index.js";
import { crearOperador } from "./operador/index.js";
import { crearRecuperacion } from "./recuperacion/index.js";
import { createRouter as crearAgatas } from "agatas";

const app = express();
const PORT = process.env.PORT || 3000;
console.log("PORT: ", PORT);
const BASE_PATH = process.env.BASE_PATH || "";

// Solo si despliegas detrás de un proxy (Railway, Render, nginx): TRUST_PROXY=1
if (process.env.TRUST_PROXY)
  app.set("trust proxy", Number(process.env.TRUST_PROXY));

const { core, db } = await connectDB();

app.get("/servidor", async (req, res) => {
  res.json({ status: "ok", db: await core.ping() });
});

const gateway = express.Router();

// Favicon de la plataforma. Va también en la raíz del dominio (donde lo piden los navegadores) aunque haya BASE_PATH.
app.use(crearIconos());
if (BASE_PATH) gateway.use(crearIconos()); // los <link> de las páginas son relativos: con BASE_PATH apuntan dentro del prefijo

// --- Autenticación ---
const auth = express.Router();
auth.use(express.json());
core.auth.montarRutas(auth);
gateway.use("/auth", auth);

gateway.use(crearLanding());

// Términos y condiciones y política de privacidad (/terminos, /privacidad); los datos del responsable salen de LEGAL_*.
gateway.use(crearLegal());

// Presentación de tobt (/tobt/info): va antes de /tobt (el servicio) y es estática, como las páginas legales.
gateway.use(crearTobtInfo());

// Presentación del juego de agatas (/agatas/info): va antes de /agatas (el servicio), estática y sin scripts.
gateway.use(crearAgatasInfo());

// Presentación de topd (/topd/info): va antes de /topd (el servicio), estática y sin scripts.
gateway.use(crearTopdInfo());

// Crear una empresa con aprobación del operador por correo (/crear-empresa, /solicitud/:token, /acceso/:token). Sin las variables
// URL_PUBLICA, OPERADOR_CORREO, RESEND_API_KEY y CORREO_REMITENTE queda desactivado y la página lo dice.
const correo = crearCorreo();
gateway.use(crearSolicitudes({ core, correo }));

// Pantalla de operador (/operador: aprobar solicitudes, ver empresas, suspender, reenviar accesos) y «¿Olvidaste tu contraseña?» (/recuperar).
// Mismas variables que arriba; sin ellas quedan desactivadas y lo avisan en el log.
gateway.use(crearOperador({ core, correo }));
gateway.use(crearRecuperacion({ core, correo }));

// --- Empleados ---
const empleados = express.Router();
empleados.use(express.json());
core.empleados.montarRutas(empleados);
gateway.use("/empleados", empleados);

// --- Clientes ---
 const clientes = express.Router();
 clientes.use(express.json({ limit: "1mb" })); // una importación admite hasta 500 filas
 core.clientes.montarRutas(clientes);
 gateway.use("/clientes", clientes);

// --- Microservicios ---
for (const { name, path, factory } of services) {
  gateway.use(path, factory({ db, core }));
  console.log(`[gateway] ${BASE_PATH}${path} montado (${name})`);
}
//-- Catalogo -- 
   const catalogo = express.Router();
   catalogo.use(express.json({ limit: "1mb" })); // una importación admite hasta 500 filas
   core.catalogo.montarRutas(catalogo);
   gateway.use("/catalogo", catalogo);

   // --- Tobt ---
gateway.use("/tobt", crearTobt({ core }));
// --- Topd (to Picking and Dispatch: ventas → picking → despacho) ---
gateway.use("/topd", crearTopd({ core }));
// --- Tocr (to Case Record: clientes, sujetos atendidos y servicios prestados por caso, con fotos) ---
gateway.use("/tocr", crearTocr({ core }));
//-- login / cuenta --
gateway.use("/cuenta", cuenta());
app.use(BASE_PATH || "/", gateway);

const promociones = express.Router();
promociones.use(express.json());
core.promociones.montarRutas(promociones);
gateway.use("/promociones", promociones);


const anuncios = express.Router();
anuncios.use(express.json());
core.anuncios.montarRutas(anuncios);
gateway.use("/anuncios", anuncios);


const kardex = express.Router();
kardex.use(express.json());
core.kardex.montarRutas(kardex);
gateway.use("/kardex", kardex);

gateway.use("/agatas", crearAgatas({ core }));

// Moderación de reseñas de platos (5.62): resena:leer / resena:gestionar. Los clientes escriben las suyas desde la carta de tobt.
const resenas = express.Router();
resenas.use(express.json());
core.resenas.montarRutas(resenas);
gateway.use("/resenas", resenas);


app.listen(PORT, () => console.log(`Gateway en puerto ${PORT}`));
