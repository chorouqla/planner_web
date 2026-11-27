# Nuevas funcionalidades del proyecto
enlace del pages : https://chorouqla.github.io/planner_web/
## 1. Temporizador de tareas — EasyTimer.js

### ¿Por qué lo hemos elegido?
Hemos elegido EasyTimer.js porque permite controlar el tiempo dedicado a cada tarea. Nos ayuda a organizar mejor el trabajo y a saber cuándo empieza y termina el tiempo programado.

### ¿Qué funciones y objetos utilizamos?
- `easytimer.Timer()`: crea un nuevo temporizador.
- `timer.start()`: inicia la cuenta atrás.
- `timer.stop()`: detiene el temporizador.
- `timer.addEventListener()`: detecta eventos del temporizador, como la actualización de los segundos o el final de la cuenta atrás.
- `timer.getTimeValues()`: obtiene el tiempo restante para mostrarlo en pantalla.

### ¿Cómo se integra en la aplicación?
El temporizador está conectado con las tareas del Kanban. Cada tarea puede tener una hora de inicio y una hora de finalización. Cuando llega la hora de inicio, comienza la cuenta atrás y el tiempo restante se muestra en la tarjeta. Al terminar, la aplicación marca el tiempo como finalizado y muestra una notificación al usuario.

---

## 2. Personalización de colores y etiquetas — Coloris

### ¿Por qué lo hemos elegido?
Hemos elegido Coloris para que el usuario pueda personalizar el color de cada tarea. Además, añadimos una etiqueta de texto para identificar el significado de cada color. Por ejemplo, se pueden utilizar colores para diferenciar asignaturas, categorías o niveles de urgencia, como «Urgente», «Estudios» o «Personal».

### ¿Qué funciones y objetos utilizamos?
- `Coloris()`: configura e inicializa el selector de colores.
- `onChange`: detecta el color que selecciona el usuario.
- `addEventListener('input', ...)`: detecta los cambios en el nombre de la etiqueta.
- `task.color`: guarda el color elegido.
- `task.colorLabel`: guarda el nombre o significado del color.

### ¿Cómo se integra en la aplicación?
El selector de color y el campo de etiqueta están disponibles en cada tarjeta del Kanban. El usuario puede elegir un color y escribir una etiqueta para identificar mejor la tarea. Estos datos se guardan junto con la información de la tarea, por lo que su personalización se mantiene en la aplicación.

---

## 3. Planificación semanal — FullCalendar

### ¿Por qué lo hemos elegido?
Hemos elegido FullCalendar porque permite visualizar y organizar las tareas en un calendario semanal. Así, el usuario puede planificar su tiempo de una forma más clara y ver qué tareas tiene programadas cada día.

### ¿Qué funciones y objetos utilizamos?
- `FullCalendar.Calendar`: crea el calendario semanal.
- `FullCalendar.Draggable`: permite arrastrar tareas desde la lista hasta el calendario.
- `render()`: muestra el calendario.
- `next()`: avanza a la semana siguiente.
- `getEvents()`: obtiene los eventos del calendario.
- `addEvent()`: añade una tarea como evento.
- `removeAllEvents()`: elimina los eventos del calendario.
- `gotoDate()`: permite navegar hasta una fecha concreta.
- `updateSize()`: actualiza el tamaño del calendario.
- `eventReceive`: gestiona las tareas que se arrastran al calendario.
- `eventDrop`: gestiona las tareas que se mueven a otro día.
- `eventClick`: permite interactuar con una tarea al hacer clic sobre ella.

### ¿Cómo se integra en la aplicación?
La planificación semanal utiliza las mismas tareas creadas en el Kanban. El usuario puede arrastrar una tarea desde la lista de planificación hasta el calendario, colocarla en el día que corresponda y moverla a otro día cuando sea necesario.

Además, la aplicación calcula y muestra el número total de horas de trabajo programadas para cada día. Esto permite visualizar la carga de trabajo diaria, distribuir mejor las tareas y evitar sobrecargar algunos días.

Al hacer clic en una tarea del calendario, el usuario también puede devolverla individualmente a la lista de planificación mediante la opción correspondiente. Por otro lado, el botón «Vaciar planificación» permite devolver todas las tareas programadas a la lista.

Los cambios se guardan en los datos de las tareas y en `localStorage`, por lo que la planificación se mantiene al volver a abrir la aplicación.
