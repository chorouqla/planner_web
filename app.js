const STORAGE_KEY = 'boardManagerTasks';

const defaultTasks = [
  { id: '101', title: 'Dissenyar base de dades', description: 'Crear esquema ERD', status: 'todo' },
  { id: '102', title: 'Configurar servidor Node', description: 'Express i CORS', status: 'in-progress' }
];

// Load saved tasks when the application opens. If there are none, use examples.
let state = loadTasks();

function loadTasks() {
  try {
    const savedTasks = localStorage.getItem(STORAGE_KEY);
    return savedTasks ? JSON.parse(savedTasks) : defaultTasks;
  } catch (error) {
    console.error('Could not load saved tasks:', error);
    return defaultTasks;
  }
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

const board = document.getElementById('board');
const form = document.getElementById('new-task-form');
const template = document.getElementById('task-card-template');

const titleInput = document.getElementById('task-title-input');
const descInput = document.getElementById('task-desc-input');
const formStatus = document.getElementById('task-status-select');

//timer variables
const scheduleModal = document.getElementById('schedule-modal');
const scheduleForm = document.getElementById('schedule-form');
const cancelSchedule = document.getElementById('cancel-schedule');
const startDateInput = document.getElementById('start-date');
const endDateInput = document.getElementById('end-date');
const startTime = document.getElementById('start-time');
const endTime = document.getElementById('end-time');

let selectedTaskId = null;
const taskTimers = new Map();
let scheduleMonitor = null;

document.addEventListener('DOMContentLoaded', () => {
  initApp();
});

function initApp() {
  renderAllTasks();
  saveTasks();
  setupEventListeners();
  setupDragAndDrop();
  updateTaskCount();
  startScheduleMonitor();
}

function createTaskCard(task) {
  const clone = template.content.cloneNode(true)
  const card = clone.querySelector('.task-card')

  card.dataset.taskId = task.id;
  clone.querySelector('.task-title').textContent = task.title;
  clone.querySelector('.task-desc').textContent = task.description;

  const statusSelect = clone.querySelector('.task-status-select')
  statusSelect.value = task.status; // selects the correct option in the card's dropdown

  if (task.status === 'done') {
    card.classList.add('completed');
  }
  // Set the task color
  if (!task.color) {
    task.color = '#4f46e5';
  }

  if (!task.colorLabel) {
    task.colorLabel = '';
  }

  const colorInput = clone.querySelector('.task-color-input');
  const colorNameInput = clone.querySelector('.task-color-name');
  colorInput.value = task.color;
  colorNameInput.value = task.colorLabel;
  card.style.setProperty('--task-color', task.color);
  // colorInput.style.backgroundColor = task.color;
  // Initialize Coloris for this task
  Coloris({
    el: colorInput,
    theme: 'pill',
    themeMode: 'light',
    alpha: false,
    onChange: (color, input) => {
      const currentCard = input.closest('.task-card');
      const taskId = currentCard.dataset.taskId;
      const currentTask = state.find(item => item.id === taskId);

      if (currentTask) {
        currentTask.color = color;
        saveTasks();
        currentCard.style.setProperty('--task-color', color);
        // input.style.backgroundColor = color
      }
    }
  });
  // Save the optional color label
  colorNameInput.addEventListener('input', () => {
    task.colorLabel = colorNameInput.value;
  });

  updateTaskScheduleDisplay(card, task);
  return clone
}

function renderAllTasks() {
  document.getElementById('todo-list').innerHTML = '';
  document.getElementById('in-progress-list').innerHTML = '';
  document.getElementById('done-list').innerHTML = '';

  state.forEach(task => {
    //search segun estado
    const container = document.getElementById(`${task.status}-list`);
    container.appendChild(createTaskCard(task))
  });
}

function setupEventListeners() {
  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const newTask = {
      id: Date.now().toString(),
      title: titleInput.value,
      description: descInput.value,
      status: formStatus.value
    };

    state.push(newTask);
    saveTasks();

    const newCard = createTaskCard(newTask);
    const container = document.getElementById(`${newTask.status}-list`);
    container.appendChild(newCard);

    form.reset();
    updateTaskCount();
    if (window.refreshPlannerTasks) window.refreshPlannerTasks();
  });

  board.addEventListener('change', (e) => {

    if (e.target.matches('.task-status-select')) {//try id the elemento cambiado esta el select
      const card = e.target.closest('.task-card');
      const id = card.dataset.taskId;
      const newStatus = e.target.value;
      const task = state.find(task => task.id === id);

      //
      if (!task) return;
      //actualizar su estado
      task.status = newStatus;
      saveTasks();

      if (newStatus === 'done') {// Si la tarea se completa, detener y eliminar su programación
        stopTaskTimer(task);
        task.startAt = null;
        task.endAt = null;
        task.scheduleFinished = false;
        task.scheduleStarted = false;
      }

      if (newStatus === 'done') {
        card.classList.add('completed')
      } else {
        card.classList.remove('completed')
      }
      const container = document.getElementById(`${newStatus}-list`);
      container.appendChild(card);
      updateTaskScheduleDisplay(card, task);
      if (window.refreshPlannerCalendar) window.refreshPlannerCalendar();
    }
  });

  board.addEventListener('click', (e) => {
    const target = e.target;

    if (target.closest('.column-header')) {
      const header = target.closest('.column-header');
      const content = header.nextElementSibling;

      content.classList.toggle('collapsed');// Ocultar o mostrar el contenido

      const icon = header.querySelector('.toggle-icon');

      if (content.classList.contains('collapsed')) {// checks whether it has it 
        icon.textContent = '▲';
      } else {
        icon.textContent = '▼';
      }
      return;
    }

    if (target.closest('.btn-schedule')) {
      const card = target.closest('.task-card');
      selectedTaskId = card.dataset.taskId;

      const task = state.find(task => task.id === selectedTaskId);

      if (!task || task.status === 'done') {
        selectedTaskId = null;
        return;
      }

      const today = new Date();
      const todayValue = formatDateInput(today.getTime());
      startDateInput.min = todayValue;
      endDateInput.min = todayValue;

      startDateInput.value = task.startAt
        ? formatDateInput(task.startAt)
        : formatDateInput(today.getTime());

      endDateInput.value = task.endAt
        ? formatDateInput(task.endAt)
        : formatDateInput(today.getTime());

      startTime.value = task.startAt
        ? formatTimeInput(task.startAt)
        : '';

      endTime.value = task.endAt
        ? formatTimeInput(task.endAt)
        : '';

      scheduleModal.classList.remove('hidden');
      return;
    }

    if (target.closest('.btn-delete')) {
      const card = target.closest('.task-card')
      const id = card.dataset.taskId;
      const task = state.find(task => task.id === id);

      if (task) {
        stopTaskTimer(task);
      }
      //we keep all the tasks where their id isnt of the deleted task
      state = state.filter(task => task.id !== id);
      saveTasks();
      card.remove();
      updateTaskCount();
      if (window.refreshPlannerCalendar) window.refreshPlannerCalendar();
      return;
    }

    if (target.closest('.btn-up')) {
      const card = target.closest('.task-card');
      const previousCard = card.previousElementSibling;

      if (previousCard) {
        card.parentElement.insertBefore(card, previousCard);
        saveTaskOrderFromBoard();
      }
      return;
    }

    if (target.closest('.btn-down')) {
      const card = target.closest('.task-card')
      const nextCard = card.nextElementSibling;

      if (nextCard) {
        card.parentElement.insertBefore(nextCard, card);
        saveTaskOrderFromBoard();
      }
      return;
    }
  });
}

function setupDragAndDrop() {
  const columns = [
    'todo-list',
    'in-progress-list',
    'done-list'
  ];

  columns.forEach(columnId => {
    const column = document.getElementById(columnId);

    Sortable.create(column, {
      group: 'tasks',
      animation: 180,
      draggable: '.task-card',

      filter: 'button, input, select, label',
      preventOnFilter: false,

      onEnd: (event) => {
        const card = event.item;
        const taskId = card.dataset.taskId;

        const task = state.find(item => item.id === taskId);

        if (!task) return;

        const oldStatus = task.status;
        const newStatus = event.to.id.replace('-list', '');

        task.status = newStatus;

        // If the task is completed, stop its timer
        if (newStatus === 'done' && oldStatus !== 'done') {
          stopTaskTimer(task);

          task.startAt = null;
          task.endAt = null;
          task.scheduleFinished = false;
          task.scheduleStarted = false;
        }

        // Update the status dropdown
        card.querySelector('.task-status-select').value = newStatus;

        // Update completed appearance
        if (newStatus === 'done') {
          card.classList.add('completed');
        } else {
          card.classList.remove('completed');
        }

        updateTaskScheduleDisplay(card, task);
        saveTasks();
        saveTaskOrderFromBoard();
      }
    });
  });
}

function saveTaskOrderFromBoard() {
  const orderedTasks = [];
  ['todo-list', 'in-progress-list', 'done-list'].forEach(columnId => {
    document.querySelectorAll(`#${columnId} .task-card`).forEach(card => {
      const task = state.find(item => item.id === card.dataset.taskId);
      if (task) orderedTasks.push(task);
    });
  });
  if (orderedTasks.length === state.length) {
    state = orderedTasks;
    saveTasks();
  }
}

function formatDateInput(timestamp) {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function formatTimeInput(timestamp) {
  const date = new Date(timestamp);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');

  return `${hours}:${minutes}`;
}

function getTaskCard(taskId) {
  return [...board.querySelectorAll('.task-card')]
    .find(card => card.dataset.taskId === taskId);
}

function updateTaskScheduleDisplay(card, task) {
  const info = card.querySelector('.schedule-info');
  const button = card.querySelector('.btn-schedule');

  button.disabled = task.status === 'done';

  if (task.status === 'done') {
    info.textContent = 'Tarea completada';
    return;
  }

  if (task.scheduleFinished) {
    info.textContent = '✓ Tiempo finalizado';
    info.classList.add('schedule-finished');
    return;
  }

  info.classList.remove('schedule-finished');

  if (!task.startAt || !task.endAt) {
    info.textContent = '';
    return;
  }

  const now = Date.now();

  if (now < task.startAt) {
    info.textContent = `Inicio: ${new Date(task.startAt).toLocaleString()}`;
    return;
  }

  info.textContent = 'Tiempo restante: ';

  const countdown = document.createElement('span');
  countdown.className = 'countdown';
  countdown.textContent = 'Calculando...';
  info.appendChild(countdown);
}

function sendNotification(title, message, type = 'info') {
  // In-app notifications work even when browser notifications are blocked.
  let container = document.getElementById('notification-container');

  if (!container) {
    container = document.createElement('div');
    container.id = 'notification-container';
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }

  const notice = document.createElement('div');
  notice.className = `app-notification ${type}`;

  const icon = document.createElement('span');
  icon.className = 'notification-icon';
  icon.textContent = type === 'success' ? '✓' : '◷';

  const content = document.createElement('div');
  content.className = 'notification-content';
  const heading = document.createElement('strong');
  heading.textContent = title;
  const description = document.createElement('p');
  description.textContent = message;
  content.append(heading, description);

  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'notification-close';
  closeButton.textContent = '×';
  closeButton.setAttribute('aria-label', 'Cerrar notificación');
  closeButton.addEventListener('click', () => notice.remove());

  notice.append(icon, content, closeButton);
  container.appendChild(notice);
  window.setTimeout(() => notice.remove(), 6500);

  // Browser notification is an optional extra, never required for the in-app alert.
  if ('Notification' in window && Notification.permission === 'granted') {
    try { new Notification(title, { body: message }); }
    catch (error) { console.warn('Browser notification unavailable:', error); }
  }
}

function formatTimer(values) {
  const totalHours = values.days * 24 + values.hours;
  const hours = String(totalHours).padStart(2, '0');
  const minutes = String(values.minutes).padStart(2, '0');
  const seconds = String(values.seconds).padStart(2, '0');

  return `${hours}:${minutes}:${seconds}`;
}

function stopTaskTimer(task) {
  const timer = taskTimers.get(task.id);

  if (timer) {
    timer.stop();
    taskTimers.delete(task.id);
  }
}

function finishTaskSchedule(task) {
  if (!task.endAt || task.scheduleFinished) return;

  stopTaskTimer(task);
  task.scheduleFinished = true;
  saveTasks();

  const card = getTaskCard(task.id);

  if (card) {
    updateTaskScheduleDisplay(card, task);
  }

  window.refreshPlannerCalendar?.();

  sendNotification(
    'Tiempo finalizado',
    `El tiempo programado para "${task.title}" ha terminado.`,
    'success'
  );
}

function startTaskTimer(task) {
  if (!task.endAt || task.scheduleFinished) return;
  const remainingSeconds = Math.ceil((task.endAt - Date.now()) / 1000);

  if (remainingSeconds <= 0) {
    finishTaskSchedule(task);
    return;
  }

  const card = getTaskCard(task.id);

  if (card) {
    updateTaskScheduleDisplay(card, task);
  }

  const timer = new easytimer.Timer();
  taskTimers.set(task.id, timer);

  timer.addEventListener('secondsUpdated', () => {
    const card = getTaskCard(task.id);

    if (!card) return;

    const countdown = card.querySelector('.countdown');

    if (countdown) {
      countdown.textContent = formatTimer(timer.getTimeValues());
    }
  });

  timer.addEventListener('targetAchieved', () => {
    finishTaskSchedule(task);
  });

  timer.start({
    countdown: true,
    startValues: {
      seconds: remainingSeconds
    }
  });

  if (!task.scheduleStarted) {
    task.scheduleStarted = true;
    saveTasks();
    sendNotification(
      '¡Tarea iniciada!',
      `Ha comenzado el tiempo de "${task.title}".`
    );
  }
}

function checkScheduledTasks() {
  const now = Date.now();

  state.forEach(task => {
    if (task.status === 'done' || task.scheduleFinished) {
      stopTaskTimer(task);
      return;
    }

    if (!task.startAt || !task.endAt) return;

    if (now >= task.endAt) {
      finishTaskSchedule(task);
      return;
    }

    if (now >= task.startAt && !taskTimers.has(task.id)) {
      startTaskTimer(task);
    }
  });
}

function startScheduleMonitor() {
  if (scheduleMonitor) {
    clearInterval(scheduleMonitor);
  }

  checkScheduledTasks();

  scheduleMonitor = setInterval(() => {
    checkScheduledTasks();
  }, 1000);
}

scheduleForm.addEventListener('submit', (e) => {
  e.preventDefault();

  const task = state.find(task => task.id === selectedTaskId);

  if (!task || task.status === 'done') {
    scheduleModal.classList.add('hidden');
    selectedTaskId = null;
    return;
  }

  const startAt = new Date(
    `${startDateInput.value}T${startTime.value}`
  ).getTime();

  const endAt = new Date(
    `${endDateInput.value}T${endTime.value}`
  ).getTime();

  if (
    !startDateInput.value ||
    !startTime.value ||
    !endDateInput.value ||
    !endTime.value ||
    Number.isNaN(startAt) ||
    Number.isNaN(endAt) ||
    endAt <= startAt
  ) {
    alert('La fecha y hora de finalización deben ser posteriores al inicio.');
    return;
  }

  if (startAt < new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime()) {
    alert('No puedes programar una tarea en un día pasado.');
    return;
  }

  stopTaskTimer(task);

  task.startAt = startAt;
  task.endAt = endAt;
  task.plannerDate = formatDateInput(startAt);
  task.scheduleFinished = false;
  task.scheduleStarted = false;
  saveTasks();

  const card = getTaskCard(task.id);

  if (card) {
    updateTaskScheduleDisplay(card, task);
  }

  scheduleModal.classList.add('hidden');
  selectedTaskId = null;

  checkScheduledTasks();
  window.refreshPlannerCalendar?.();
});

cancelSchedule.addEventListener('click', () => {
  scheduleModal.classList.add('hidden');
  selectedTaskId = null;
});

class TaskBadge extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() { this.render(); }
  static get observedAttributes() { return ['count']; }
  attributeChangedCallback(name, oldValue, newValue) { if (oldValue !== newValue) this.render(); }

  render() {
    const val = this.getAttribute('count') || '0';

    this.shadowRoot.innerHTML = `
    <style>
      .badge {
        background-color: #2563eb;
        color: white;
        padding: 6px 12px;
        border-radius: 20px;
        font-size: 14px;
        font-weight: bold;
      }
    </style>

    <span class="badge">
      Total tasks: ${val}
    </span>
  `;
  }
}
//This tells the browser that whenever it encounters: <task-badge></task-badge>, it should use our TaskBadge class
customElements.define('task-badge', TaskBadge);

function updateTaskCount() {
  const total = board.querySelectorAll('.task-card').length;
  const badge = document.getElementById('global-badge');
  badge.setAttribute('count', total);
}


// DRIVER.JS - GUIDED TOUR

function setupGuidedTour() {

  const driver = window.driver.js.driver;

  const boardTour = driver({
    showProgress: true,
    animate: true,
    smoothScroll: true,
    overlayOpacity: 0.65,

    nextBtnText: 'Siguiente',
    prevBtnText: 'Anterior',
    doneBtnText: 'Finalizar',


    steps: [

      {
        element: '#new-task-form',
        popover: {
          title: '1. Crear tu primera tarea',
          description: 'Escribe un título y una descripción. Selecciona Por hacer y pulsa Añadir tarea para continuar.'
        }
      },

      {
        element: '#todo-list .task-card:last-child .task-color-input',
        popover: {
          title: '2. Elegir un color',
          description: 'Haz clic aquí y selecciona un color para identificar tu tarea. ¡Personalízala!'
        }
      },

      {
        element: '#todo-list .task-card:last-child .task-color-name',
        popover: {
          title: '3. Añadir una etiqueta',
          description: 'Puedes poner un nombre al color, como Personal, Urgente o Estudios. Es opcional.'
        }
      },

      {
        element: '#todo-list .task-card:last-child .btn-schedule',
        popover: {
          title: '4. Programar tu tarea',
          description: 'Pulsa Programar para establecer cuándo quieres empezar y terminar.'
        }
      },

      {
        element: '#schedule-modal',
        popover: {
          title: '5. Configurar el horario',
          description: 'Selecciona la fecha y la hora de inicio y de finalización.'
        }
      },

      {
        element: '#schedule-form button[type="submit"]',
        popover: {
          title: '6. Guardar la programación',
          description: 'Pulsa Guardar programación para guardar el horario de tu tarea.'
        }
      },

      {
        element: '#board',
        popover: {
          title: '7. Tu tablero',
          description: 'Aquí puedes organizar tus tareas en Por hacer, En proceso y Completado.'
        }
      },

      {
        element: '.nav-link[data-view="planner"]',
        popover: {
          title: '8. Abrir el planificador semanal',
          description: 'Ahora vamos a organizar la tarea que acabas de crear. Haz clic aquí para entrar.'
        },
        onNextClick: (element, step, options) => {
          document.querySelector('.nav-link[data-view="planner"]').click();
          options.driver.moveNext();
        }
      },

      {
        element: '#planner-view',
        popover: {
          title: '9. Organizar tu semana',
          description: 'A la izquierda aparecen las tareas que todavía no has colocado. A la derecha tienes los días de tu semana. Arrastra la tarea que acabas de crear hasta el día que quieras.'
        }
      },

      {
        element: '.fc-nextWeek-button',
        popover: {
          title: '10. Planificar semanas futuras',
          description: 'Puedes avanzar a otras semanas y organizar tus tareas con antelación.',
        },
        skipMissingElement: true
      },

      {
        element: '#clear-planner',
        popover: {
          title: '11. Vaciar planificación',
          description: 'Puedes devolver todas las tareas a la lista de la izquierda sin borrar sus propiedades.'
        }
      },

      {
        element: '#start-tour',
        popover: {
          title: '¡Ya conoces Planner!',
          description: 'Crea tus tareas, personalízalas, programa tus horarios y organiza tu semana. ¡Ya puedes empezar!'
        }
      }

    ]

  });

  document.getElementById('start-tour').addEventListener('click', () => {
    boardTour.drive();
  });
}

// Initialize the guided tour
setupGuidedTour();

