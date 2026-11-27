/* WEEKLY PLANNER — FullCalendar + the existing Board Manager task data */

let weeklyCalendar = null;
let plannerDraggable = null;

// Keep older tasks that were already visible in the calendar marked as planned.
state.forEach(task => {
  if (task.startAt && task.endAt && !Object.prototype.hasOwnProperty.call(task, 'plannerDate')) {
    task.plannerDate = localDateKey(new Date(task.startAt));
  }
});
saveTasks();

function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}


function getReadableTextColor(hexColor) {
  const hex = String(hexColor || '#8b7cff').replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(hex)) return '#ffffff';
  const channels = [0, 2, 4].map(index => parseInt(hex.slice(index, index + 2), 16) / 255);
  const linear = channels.map(value => value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4));
  const luminance = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  return luminance > 0.42 ? '#172033' : '#ffffff';
}

function getTaskDuration(task) {
  if (!task.startAt || !task.endAt) return 0;
  return Math.max(0, task.endAt - task.startAt);
}

function formatDuration(milliseconds) {
  const totalMinutes = Math.round(milliseconds / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours && minutes) return `${hours} h ${minutes} min`;
  if (hours) return `${hours} h`;
  return `${minutes} min`;
}

function formatTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit'
  });
}

// In the weekly overview, show an overnight task only on its start day.
// Its real end time and duration remain stored on the task.
function getCalendarVisualEnd(start, end) {
  const startDate = new Date(start);
  const endDate = new Date(end);
  const midnightAfterStart = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + 1);
  return endDate > midnightAfterStart ? midnightAfterStart : endDate;
}

function getTaskById(taskId) {
  return state.find(task => task.id === taskId);
}

function renderPlannerTaskList() {
  const list = document.getElementById('planner-task-list');
  const count = document.getElementById('planner-task-count');
  if (!list || !count) return;

  list.innerHTML = '';
  // Only tasks not yet placed on any calendar day stay in this tray.
  const tasks = state.filter(task => task.status !== 'done' && !task.plannerDate);
  count.textContent = tasks.length;

  if (tasks.length === 0) {
    list.innerHTML = '<div class="planner-empty">No tienes tareas pendientes. Crea una en Mi tablero y aparecerá aquí.</div>';
    return;
  }

  tasks.forEach(task => {
    const item = document.createElement('article');
    const hasSchedule = Boolean(task.startAt && task.endAt && getTaskDuration(task) > 0);
    item.className = `planner-task${hasSchedule ? '' : ' planner-task-disabled'}`;
    item.dataset.taskId = task.id;
    const taskColor = task.color || '#8b7cff';
    const taskTextColor = getReadableTextColor(taskColor);
    item.style.setProperty('--task-color', taskColor);
    item.style.setProperty('--task-text-color', taskTextColor);
    item.style.backgroundColor = taskColor;
    item.style.color = taskTextColor;

    const top = document.createElement('div');
    top.className = 'planner-task-top';
    const title = document.createElement('strong');
    title.textContent = task.title;
    title.style.color = taskTextColor;
    const grip = document.createElement('span');
    grip.className = 'planner-grip';
    grip.textContent = hasSchedule ? '⠿' : '•••';
    top.append(title, grip);

    const description = document.createElement('p');
    description.textContent = task.description || 'Sin descripción';
    description.style.color = taskTextColor;

    const meta = document.createElement('div');
    meta.className = 'planner-task-meta';
    if (hasSchedule) {
      const time = document.createElement('span');
      time.textContent = `${formatTime(task.startAt)} – ${formatTime(task.endAt)}`;
      time.style.color = taskTextColor;
      const duration = document.createElement('span');
      duration.textContent = formatDuration(getTaskDuration(task));
      duration.style.color = taskTextColor;
      meta.append(time, duration);
    } else {
      const note = document.createElement('span');
      note.textContent = 'Programa primero esta tarea en Mi tablero';
      note.style.color = taskTextColor;
      meta.append(note);
    }

    item.append(top, description, meta);
    list.appendChild(item);
  });

  if (plannerDraggable) plannerDraggable.destroy();
  if (window.FullCalendar && window.FullCalendar.Draggable) {
    plannerDraggable = new FullCalendar.Draggable(list, {
      itemSelector: '.planner-task:not(.planner-task-disabled)',
      eventData: function (element) {
        const task = getTaskById(element.dataset.taskId);
        if (!task) return { create: false };
        return {
          title: task.title,
          allDay: true,
          duration: '01:00',
          create: true,
          extendedProps: { taskId: task.id }
        };
      }
    });
  }
}

function getPlannerEvents() {
  return state
    .filter(task => task.status !== 'done' && task.plannerDate && task.startAt && task.endAt)
    .map(task => ({
      id: task.id,
      title: task.title,
      start: new Date(task.startAt),
      end: getCalendarVisualEnd(task.startAt, task.endAt),
      allDay: false,
      backgroundColor: task.color || '#8b7cff',
      borderColor: task.color || '#8b7cff',
      textColor: getReadableTextColor(task.color),
      extendedProps: {
        taskId: task.id,
        scheduleFinished: Boolean(task.scheduleFinished),
        colorLabel: task.colorLabel || '',
        actualEndTimeLabel: formatTime(task.endAt)
      }
    }));
}

function getDayWorkload(date) {
  const key = localDateKey(date);
  return state.reduce((total, task) => {
    if (task.status === 'done' || !task.plannerDate || !task.startAt || !task.endAt) return total;
    return localDateKey(new Date(task.startAt)) === key
      ? total + getTaskDuration(task)
      : total;
  }, 0);
}

function updatePlannerWorkload() {
  document.querySelectorAll('#weekly-calendar .fc-col-header-cell').forEach(cell => {
    const dateValue = cell.getAttribute('data-date');
    if (!dateValue) return;
    const date = new Date(`${dateValue}T12:00:00`);
    let total = cell.querySelector('.planner-day-load');
    if (!total) {
      total = document.createElement('span');
      total.className = 'planner-day-load';
      cell.querySelector('.fc-col-header-cell-cushion')?.appendChild(total);
    }
    const workload = getDayWorkload(date);
    total.textContent = workload ? `${formatDuration(workload)} de trabajo` : 'Sin tareas';
    total.classList.toggle('has-work', workload > 0);
  });
}

function refreshPlannerCalendar() {
  if (!weeklyCalendar) return;
  weeklyCalendar.removeAllEvents();
  getPlannerEvents().forEach(event => weeklyCalendar.addEvent(event));
  updatePlannerWorkload();
  renderPlannerTaskList();
}

function updateMainTaskCard(task) {
  const card = getTaskCard(task.id);
  if (card) updateTaskScheduleDisplay(card, task);
}

function moveTaskToCalendarDay(task, targetDate) {
  const oldStart = new Date(task.startAt);
  const duration = getTaskDuration(task);
  const newStart = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth(),
    targetDate.getDate(),
    oldStart.getHours(),
    oldStart.getMinutes(),
    oldStart.getSeconds()
  );
  const newEnd = new Date(newStart.getTime() + duration);

  stopTaskTimer(task);
  task.startAt = newStart.getTime();
  task.endAt = newEnd.getTime();
  task.plannerDate = localDateKey(newStart);

  // Moving a task to a new date gives it a fresh scheduled run.
  // Keep its duration and other properties, but clear the previous timer result.
  task.scheduleFinished = false;
  task.scheduleStarted = false;
  saveTasks();
  updateMainTaskCard(task);
  checkScheduledTasks();
  return { start: newStart, end: newEnd };
}

function initWeeklyPlanner() {
  const calendarElement = document.getElementById('weekly-calendar');
  if (!calendarElement || !window.FullCalendar) return;

  const today = new Date();
  const todayKey = localDateKey(today);

  weeklyCalendar = new FullCalendar.Calendar(calendarElement, {
    initialView: 'dayGridWeek',
    initialDate: today,
    firstDay: 1,
    locale: 'es',
    height: 'auto',
    contentHeight: 'auto',
    expandRows: false,
    fixedWeekCount: false,
    headerToolbar: {
      left: 'prev,next today',
      center: 'title',
      right: 'nextWeek'
    },
    customButtons: {
      nextWeek: {
        text: 'Siguiente semana',
        click: function () { weeklyCalendar.next(); }
      }
    },
    buttonText: { today: 'Hoy', prev: 'Anterior', next: 'Siguiente' },
    validRange: { start: todayKey },
    editable: true,
    droppable: true,
    eventStartEditable: true,
    eventDurationEditable: false,
    eventOverlap: true,
    eventOrder: 'start',
    eventOrderStrict: true,
    displayEventTime: true,
    dayMaxEvents: false,
    dayMaxEventRows: false,
    events: getPlannerEvents(),
    eventClassNames: function (info) {
      return info.event.extendedProps.scheduleFinished ? ['planner-event-finished'] : [];
    },
    eventContent: function (info) {
      const wrapper = document.createElement('div');
      wrapper.className = 'planner-event-content';
      const eventColor = info.event.backgroundColor || '#8b7cff';
      const readableColor = getReadableTextColor(eventColor);
      wrapper.style.color = readableColor;
      const title = document.createElement('strong');
      title.textContent = info.event.title;
      title.style.color = readableColor;
      const time = document.createElement('span');
      time.textContent = info.event.start
        ? `${formatTime(info.event.start.getTime())}${info.event.extendedProps.actualEndTimeLabel ? ` – ${info.event.extendedProps.actualEndTimeLabel}` : ''}`
        : '';
      time.style.color = readableColor;
      wrapper.append(title, time);
      if (info.event.extendedProps.scheduleFinished) {
        const finished = document.createElement('small');
        finished.textContent = '✓ Tiempo finalizado';
        finished.style.color = readableColor;
        wrapper.appendChild(finished);
      }
      return { domNodes: [wrapper] };
    },
    eventReceive: function (info) {
      const taskId = info.event.extendedProps.taskId;
      const task = getTaskById(taskId);
      if (!task || !task.startAt || !task.endAt) {
        info.event.remove();
        return;
      }

      // Remove the previous calendar copy if this task was already planned.
      weeklyCalendar.getEvents().forEach(existingEvent => {
        if (existingEvent !== info.event && existingEvent.extendedProps.taskId === task.id) {
          existingEvent.remove();
        }
      });

      // The drop chooses the destination day. Rebuild the calendar from the
      // saved task data so the event keeps a stable task ID and remains visible
      // after navigating to another week and coming back.
      const droppedDate = info.event.start;
      if (!droppedDate) {
        info.event.remove();
        return;
      }
      const newDates = moveTaskToCalendarDay(task, droppedDate);
      refreshPlannerCalendar();
      window.dispatchEvent(new Event('planner-task-dropped'));
      sendNotification('Tarea planificada', `“${task.title}” se ha colocado en ${newDates.start.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}.`, 'success');
    },
    eventDrop: function (info) {
      const task = getTaskById(info.event.extendedProps.taskId || info.event.id);
      if (!task || !info.event.start) return;
      const newStart = info.event.start;
      const newDates = moveTaskToCalendarDay(task, newStart);
      info.event.setDates(newDates.start, getCalendarVisualEnd(newDates.start, newDates.end));
      info.event.setExtendedProp('actualEndTimeLabel', formatTime(newDates.end.getTime()));
      info.event.setProp('backgroundColor', task.color || '#8b7cff');
      info.event.setProp('borderColor', task.color || '#8b7cff');
      info.event.setProp('textColor', getReadableTextColor(task.color));
      refreshPlannerCalendar();
    },
    eventClick: function (info) {
      const task = getTaskById(info.event.extendedProps.taskId || info.event.id);
      if (!task) return;

      // Dragging moves tasks within the visible week. This lets users move one
      // to any future week as well, without putting planned tasks back in the tray.
      const currentDate = localDateKey(info.event.start);
      const requestedDate = window.prompt(
        `Mover “${task.title}” a otra fecha.\nEscribe una fecha (AAAA-MM-DD).\nDeja el campo vacío para devolver la tarea a la lista de la izquierda sin borrar sus propiedades.`,
        currentDate
      );
      if (requestedDate === null) return;

      if (requestedDate.trim() === '') {
        delete task.plannerDate;
        saveTasks();
        info.event.remove();
        updatePlannerWorkload();
        renderPlannerTaskList();
        sendNotification('Tarea devuelta a la lista', `“${task.title}” conserva su horario y sus propiedades.`, 'success');
        return;
      }

      if (!/^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) {
        sendNotification('Fecha no válida', 'Usa el formato AAAA-MM-DD.');
        return;
      }
      const targetDate = new Date(`${requestedDate}T12:00:00`);
      if (Number.isNaN(targetDate.getTime()) || localDateKey(targetDate) !== requestedDate) {
        sendNotification('Fecha no válida', 'Comprueba el día que has escrito.');
        return;
      }
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (targetDate < today) {
        sendNotification('Día no disponible', 'No puedes planificar tareas en días anteriores a hoy.');
        return;
      }

      const newDates = moveTaskToCalendarDay(task, targetDate);
      weeklyCalendar.gotoDate(newDates.start);
      refreshPlannerCalendar();
    },
    eventDidMount: function (info) {
      const task = getTaskById(info.event.extendedProps.taskId || info.event.id);
      if (task) {
        const taskColor = task.color || '#8b7cff';
        const readableColor = getReadableTextColor(taskColor);
        info.el.style.setProperty('background-color', taskColor, 'important');
        info.el.style.setProperty('border-color', taskColor, 'important');
        info.el.style.setProperty('color', readableColor, 'important');
        info.el.style.setProperty('--fc-event-text-color', readableColor);
        info.el.querySelectorAll('*').forEach(child => {
          child.style.setProperty('color', readableColor, 'important');
        });
      }
      if (info.event.extendedProps.scheduleFinished) {
        info.el.setAttribute('title', '✓ Tiempo finalizado');
      }
    },
    datesSet: function () {
      requestAnimationFrame(updatePlannerWorkload);
    },
    eventsSet: function () {
      requestAnimationFrame(updatePlannerWorkload);
    }
  });

  weeklyCalendar.render();
  renderPlannerTaskList();
  updatePlannerWorkload();
}

function showPlannerView(viewName) {
  const board = document.getElementById('board');
  const formContainer = document.querySelector('.form-container');
  const plannerView = document.getElementById('planner-view');
  const isPlanner = viewName === 'planner';

  board.classList.toggle('hidden', isPlanner);
  formContainer.classList.toggle('hidden', isPlanner);
  plannerView.classList.toggle('hidden', !isPlanner);

  document.querySelectorAll('.nav-link[data-view]').forEach(link => {
    link.classList.toggle('active', link.dataset.view === viewName);
  });

  if (isPlanner) {
    renderPlannerTaskList();
    if (weeklyCalendar) {
      weeklyCalendar.updateSize();
      updatePlannerWorkload();
    }
  }
}

function clearWeeklyPlan() {
  const plannedTasks = state.filter(task => task.plannerDate);
  if (!plannedTasks.length) {
    sendNotification('Planificación vacía', 'No hay tareas programadas para borrar.');
    return;
  }

  const confirmed = window.confirm('¿Quieres quitar todas las tareas del calendario? Volverán a la lista de la izquierda y conservarán sus horas, duración, colores y demás propiedades.');
  if (!confirmed) return;

  plannedTasks.forEach(task => {
    // Only remove the planner placement. Keep the task's programmed start/end,
    // duration, colour, label and timer state so it can be planned again.
    delete task.plannerDate;
  });

  saveTasks();
  renderAllTasks();
  updateTaskCount();
  if (weeklyCalendar) {
    weeklyCalendar.removeAllEvents();
    updatePlannerWorkload();
  }
  renderPlannerTaskList();
  sendNotification('Planificación vaciada', 'Las tareas han vuelto a la lista. Sus horarios y propiedades se han conservado.', 'success');
}

document.addEventListener('DOMContentLoaded', function () {
  initWeeklyPlanner();

  document.querySelectorAll('.nav-link[data-view]').forEach(link => {
    link.addEventListener('click', function (event) {
      event.preventDefault();
      showPlannerView(link.dataset.view);
    });
  });

  document.getElementById('clear-planner').addEventListener('click', clearWeeklyPlan);
});

window.refreshPlannerCalendar = refreshPlannerCalendar;
window.refreshPlannerTasks = renderPlannerTaskList;
