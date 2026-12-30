# Stock Papel

Sistema de gestión y control de stock para una imprenta gráfica.

Stock Papel permite administrar productos de papel, controlar existencias, registrar movimientos y gestionar usuarios y permisos desde una aplicación web conectada a un servidor local.

El proyecto también incluye un cliente de escritorio para conectarse al servidor dentro de una red LAN y una aplicación para instalar y administrar el servidor.

---

## Estructura del proyecto

```text
Stock-Papel/
│
├── backend/
│   └── API, servidor Node.js, MongoDB y descubrimiento LAN
│
├── frontend/
│   └── Aplicación web React
│
├── cliente/
│   └── Aplicación Electron para los puestos de trabajo
│
├── servidorinstaller/
│   └── Aplicación Electron para instalar y administrar el servidor
│
├── .gitignore
└── README.md
```

---

## Arquitectura

```text
                    RED LOCAL (LAN)
                           │
                           │
                ┌──────────▼──────────┐
                │   Stock Papel       │
                │      Server         │
                │                     │
                │ Node.js + Express   │
                │ MongoDB             │
                └──────────┬──────────┘
                           │
                           │ HTTP / API
                           │
                ┌──────────▼──────────┐
                │      Cliente        │
                │      Electron       │
                │                     │
                │ React + Axios       │
                └─────────────────────┘
```

El sistema está compuesto por:

* **Backend:** API REST, lógica del servidor, conexión con MongoDB y descubrimiento del servidor dentro de la red.
* **Frontend:** interfaz principal desarrollada con React y Chakra UI.
* **Cliente:** aplicación Electron utilizada para ejecutar el frontend y conectarse al servidor dentro de la red LAN.
* **Servidor Installer:** aplicación Electron utilizada para instalar, iniciar, detener y administrar el servidor Stock Papel.

---

# Tecnologías

## Frontend

* React
* Vite
* Chakra UI
* Axios

## Backend

* Node.js
* Express
* MongoDB
* Mongoose
* CORS
* dotenv

## Aplicaciones de escritorio

* Electron
* Electron Builder

---

# Funcionalidades

## Gestión de stock

* Consulta del stock actual.
* Ingreso de papel.
* Egreso de papel.
* Ajustes de stock.
* Control de stock mínimo.
* Clasificación de productos por prioridad.
* Gestión de tipos de papel.
* Gestión de gramajes.
* Gestión de medidas.
* Activación y desactivación de productos.

## Movimientos

El sistema registra los movimientos realizados sobre el stock, permitiendo mantener un historial de las operaciones.

Entre los movimientos principales se encuentran:

* Ingresos.
* Egresos.
* Ajustes.

## Usuarios y permisos

Stock Papel cuenta con un sistema de usuarios y roles.

Roles principales:

* Administrador.
* Administrativo.
* Guillotinista.
* Espectador.

Los permisos permiten controlar qué operaciones puede realizar cada usuario dentro del sistema. El servidor los comprueba en cada petición; la interfaz solo oculta lo que el usuario no puede hacer.

### Sesiones

* Al iniciar sesión, el servidor entrega un token que dura 12 horas. La API lo exige en la cabecera `Authorization: Bearer <token>`.
* Cerrar sesión, cambiar la contraseña o desactivar al usuario invalida sus sesiones.
* Después de 5 contraseñas incorrectas, ese usuario queda bloqueado 15 minutos en ese equipo.
* Las contraseñas nuevas deben tener al menos 6 caracteres.

## Administración

El sistema contempla módulos administrativos para la gestión de operaciones internas, incluyendo:

* Caja diaria.
* Registro de cheques.
* Consulta de información histórica.

---

# Instalación para desarrollo

## Requisitos

Antes de comenzar es necesario tener instalado:

* Node.js
* npm
* MongoDB

---

# Backend

Entrar en la carpeta:

```bash
cd backend
```

Instalar dependencias:

```bash
npm install
```

Configurar las variables de entorno necesarias.

Ejemplo:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/stock-papel
```

Iniciar el servidor:

```bash
npm start
```

El backend utiliza:

```text
http://localhost:5000
```

La API se encuentra disponible bajo:

```text
http://localhost:5000/api
```

---

# Frontend

Entrar en la carpeta:

```bash
cd frontend
```

Instalar dependencias:

```bash
npm install
```

Iniciar el entorno de desarrollo:

```bash
npm run dev
```

Vite proporcionará la dirección local correspondiente, normalmente:

```text
http://localhost:5173
```

El backend tiene que estar iniciado en el puerto 5000: Vite le reenvía las peticiones a `/api`.

Con el servidor instalado, la interfaz también se puede abrir desde un navegador de la red:

```text
https://NOMBRE-DEL-SERVIDOR:5443
```

---

# Cliente Electron

Entrar en:

```bash
cd cliente
```

Instalar dependencias:

```bash
npm install
```

Ejecutar:

```bash
npm start
```

El cliente Electron carga la aplicación frontend compilada y utiliza Axios para comunicarse con el servidor Stock Papel.

El cliente puede utilizar el mecanismo de descubrimiento LAN para localizar el servidor dentro de la red.

---

# Servidor Installer

Entrar en:

```bash
cd ServidorInstaller/ServerLauncher
```

Instalar dependencias (también hacen falta las de `Backend` y `Frontend`):

```bash
npm ci
```

Ejecutar durante el desarrollo:

```bash
npm start
```

La aplicación permite administrar el servidor Stock Papel y sus servicios asociados.

## Generar el instalador

Estos programas no están en el repositorio. Hay que copiarlos una vez en `ServidorInstaller/`:

| Archivo | Origen |
|---|---|
| `Node/node.exe` | Node.js para Windows x64, 20.19 o posterior |
| `Mongodb/bin/mongod.exe` | MongoDB Community Server, **la misma versión que ya usa el servidor** |
| `Mongodb/bin/mongodump.exe` y `mongorestore.exe` | MongoDB Database Tools |
| `Tools/vc_redist.x64.exe` | Microsoft Visual C++ Redistributable x64 |

Después:

```bash
npm run dist
```

El comando copia el backend vigente con sus dependencias de producción, compila la interfaz y genera el instalador en `ServerLauncher/dist`. Si falta algo, se detiene e indica qué.

`ServidorInstaller/Backend` es una carpeta generada: los cambios se hacen siempre en `Backend/`. El instalador no incluye archivos `.env`; la configuración está en `Tools/configuracion.js`.

## Primera instalación

Con el servidor activo, abrir **Sistema → Crear el primer administrador**. Solo funciona mientras no haya usuarios.

## Puertos

El servidor necesita libres los puertos 27017, 5000 y 5443. Si el firewall tiene reglas por puerto, hay que permitir el 5443 (TCP) y el 41234 (UDP). Si otro MongoDB está instalado como servicio en la misma PC, hay que detenerlo antes.

## Actualizar un servidor instalado

1. Crear un backup desde **Base de datos → Crear backup**.
2. Elegir **Salir** en el ícono de la bandeja y esperar unos segundos.
3. Ejecutar el instalador nuevo. Los datos están fuera de la carpeta del programa.
4. Actualizar también el cliente de cada PC: el anterior no admite la conexión cifrada.

## Conexión cifrada

El servidor atiende en `https://NOMBRE-DE-LA-PC:5443`. El puerto 5000 solo muestra un aviso con la dirección nueva.

**Cliente de escritorio.** Al abrir busca los servidores de la red. Si hay uno solo y ya lo conoce, entra directo; si hay varios, muestra sus nombres para elegir. La primera vez que se usa cada servidor, muestra un código que hay que comparar con el de la pestaña **Servidor** de Stock Papel Server. Para cambiar de servidor: **Configuración → Servidor**, o el enlace de la pantalla de usuarios. Ahí mismo se activa la conexión automática al último usado, que evita la pregunta aunque haya varios.

**Nombre del servidor.** Se cambia en Stock Papel Server, en **Sistema → Nombre del servidor**. Si no se define, es el nombre de la PC.

**Navegador.** Mostrará una advertencia, porque el certificado es propio. Para quitarla en una PC de confianza, copiar desde el servidor `C:\ProgramData\Stock Papel Server\certificado-stock-papel.crt`, abrirlo e instalarlo en "Entidades de certificación raíz de confianza", y entrar por el nombre de la PC en lugar de la IP.

## Claves del servidor

La primera vez que inicia, el servidor genera sus claves en `C:\ProgramData\Stock Papel Server\seguridad`: la contraseña de MongoDB y la clave del certificado. Solo puede leerlas el usuario de Windows que ejecuta el servidor y los administradores.

* No borrar esa carpeta: sin ella no se puede abrir la base de datos.
* Los backups no dependen de ella: se pueden importar en otro servidor.
* Los backups **no están cifrados**. Hay que guardarlos en un lugar protegido.

## Transacciones

MongoDB funciona como un *replica set* de un solo equipo, que el servidor configura solo. En desarrollo, con un MongoDB común, el backend funciona igual, pero avisa que trabaja sin transacciones.

## Copias automáticas

Antes de importar una base se guarda una copia de la actual en `C:\ProgramData\Stock Papel Server\backups`.

---

# Descubrimiento del servidor

Stock Papel utiliza descubrimiento dentro de la red LAN para facilitar la conexión de los clientes.

El servidor anuncia información similar a:

```json
{
  "servicio": "stock-papel",
  "id": "servidor-principal",
  "nombre": "Stock Papel",
  "puerto": 5000,
  "puertoSeguro": 5443,
  "huella": "huella SHA-256 del certificado"
}
```

El cliente utiliza esta información para localizar el servidor sin depender exclusivamente de una IP configurada manualmente.

---

# Base de datos

Stock Papel utiliza MongoDB.

La base de datos utilizada por el sistema es:

```text
stock-papel
```

Los datos de MongoDB son locales al servidor y **no forman parte del repositorio Git**.

Los backups de la base de datos tampoco deben subirse al repositorio.

---

# Seguridad

No subir al repositorio:

* Contraseñas.
* Tokens.
* Claves privadas.
* Archivos `.env`.
* Bases de datos.
* Backups.
* Datos reales de usuarios.
* Instaladores generados.
* Ejecutables generados.

Las configuraciones sensibles deben mantenerse fuera del repositorio.

Cuando sea necesario documentar variables de entorno, utilizar un archivo:

```text
.env.example
```

sin credenciales reales.

---

# Build

Los instaladores y ejecutables generados para distribución no forman parte del código fuente del proyecto.

Los builds deben generarse localmente utilizando las configuraciones de Electron Builder correspondientes a cada aplicación.

---

# Flujo de trabajo recomendado

Actualizar el repositorio:

```bash
git pull
```

Instalar dependencias cuando sea necesario:

```bash
npm install
```

Después de realizar cambios:

```bash
git status
```

Agregar los archivos:

```bash
git add .
```

Crear el commit:

```bash
git commit -m "Descripción del cambio"
```

Subir los cambios:

```bash
git push
```

---

# Convención de commits

Se recomienda utilizar mensajes de commit descriptivos.

Ejemplos:

```text
feat: agregar módulo de caja diaria
feat: agregar registro de cheques
feat: agregar permisos administrativos
fix: corregir descubrimiento del servidor
fix: corregir actualización del stock
refactor: reorganizar módulo de usuarios
style: mejorar modal de perfil
docs: actualizar documentación
```

---

# Estado del proyecto

Stock Papel se encuentra actualmente en desarrollo.

El repositorio contiene:

* Backend.
* Frontend.
* Cliente Electron.
* Servidor/instalador Electron.
* Sistema de usuarios y permisos.
* Gestión de stock.
* Registro de movimientos.
* Comunicación mediante API REST.
* MongoDB.
* Descubrimiento del servidor dentro de la red LAN.

Nuevos módulos y funcionalidades serán incorporados progresivamente.

---

# Licencia

Este proyecto es de uso privado.

La licencia y las condiciones de distribución podrán definirse posteriormente.
