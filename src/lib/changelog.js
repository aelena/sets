/**
 * What changed, newest first: shown once after an update (WhatsNew.svelte). Each release adds its
 * entry here together with the version bump in package.json. Two or three short lines per language.
 */
export const CHANGELOG = [
  {
    version: '0.20.1',
    en: ['Fix: the recap image starts right under the header, with or without a title, and nothing is cut off any more: long names and sets wrap, and a long session goes on in a second image (or more), shared together.'],
    es: ['Arreglo: la imagen de resumen empieza justo bajo la cabecera, con título o sin él, y ya no se corta nada: los nombres y series largos pasan a otra línea, y una sesión larga sigue en una segunda imagen (o más), que se comparten juntas.'],
  },
  {
    version: '0.20.0',
    en: ['Over 90 more gym exercises for everybody, named and described in English and Spanish: machines, cables, landmine, calves, sumo deadlift, weighted push-ups and more. New groups: Landmine, Forearms and Functional.', 'Exercises added by hand at the gym now have proper names; your own notes, targets and history stay as they were. Repeated exercises that were never used are folded into one.'],
    es: ['Más de 90 ejercicios de gimnasio nuevos para todos, con nombre y descripción en inglés y español: máquinas, poleas, landmine, gemelos, peso muerto sumo, flexiones con peso y más. Grupos nuevos: Landmine, Antebrazos y Funcional.', 'Los ejercicios añadidos a mano en el gimnasio tienen ahora nombres correctos; tus notas, objetivos e historial siguen como estaban. Los repetidos que nunca se usaron se unen en uno.'],
  },
  {
    version: '0.19.2',
    en: ['Fix: exercises marked "per side" now count both sides in the kg totals. Log the reps of one side: 10 reps of 10 kg are 200 kg. Past sessions are recounted too.'],
    es: ['Arreglo: los ejercicios marcados "por lado" cuentan ahora los dos lados en los totales de kg. Anota las reps de un lado: 10 reps de 10 kg son 200 kg. Las sesiones pasadas también se recalculan.'],
  },
  {
    version: '0.19.1',
    en: ['Fix: your body weight now counts in the kg totals only for moves that lift the whole body (pull-ups, chin-ups, dips). Push-ups, crunches and the like no longer add it, past sessions included.', 'Edit → exercise → "Counts my body weight" to change it for any exercise.'],
    es: ['Arreglo: tu peso corporal cuenta en los totales de kg solo en los movimientos que levantan el cuerpo entero (dominadas, fondos). Las flexiones, los abdominales y similares ya no lo suman, también en sesiones pasadas.', 'Editar → ejercicio → "Cuenta mi peso corporal" para cambiarlo en cualquier ejercicio.'],
  },
  {
    version: '0.19.0',
    en: ['Interval routines as JSON files: import them (one, several, or a whole library), edit, duplicate and export them. A free field for the link to the post or video it comes from, and notes.', 'Steps by reps ("50 crunches"): no countdown, tap Done to go on. Rests anywhere in the routine, and exercise names in English or Spanish.', 'A congratulations screen when you finish a routine.'],
    es: ['Rutinas de intervalos en archivos JSON: impórtalas (una, varias o una biblioteca entera), edítalas, duplícalas y expórtalas. Un campo libre para el enlace al post o vídeo de donde sale, y notas.', 'Pasos por repeticiones ("50 crunches"): sin cuenta atrás, toca Hecho para seguir. Descansos en cualquier punto de la rutina, y nombres de ejercicios en inglés o español.', 'Una pantalla de enhorabuena al terminar una rutina.'],
  },
  {
    version: '0.18.0',
    en: ['Plans: a new Plan tab for 30-day challenges and the like. Import one as JSON and choose its start date and name (a template for your AI assistant is there), train each day from its own tab on Train, see done and missed days, add the days to your Calendar, start a plan again later.', 'Intervals: write a Tabata or HIIT routine as text ("30 s climbers - 30 s burpees") and run it full screen, current and next exercise, the last 5 seconds flashing.', 'After a session, an optional "How did it go?" note before the summary.'],
    es: ['Planes: una pestaña Plan para retos de 30 días y similares. Impórtalo en JSON y elige su fecha de inicio y su nombre (hay una plantilla para tu asistente de IA), entrena cada día desde su propia pestaña en Entrenar, mira los días hechos y perdidos, añade los días a tu Calendario, vuelve a empezar un plan más adelante.', 'Intervalos: escribe una rutina Tabata o HIIT como texto ("30 s escaladores - 30 s burpees") y ejecútala a pantalla completa, ejercicio actual y siguiente, los últimos 5 segundos parpadeando.', 'Tras una sesión, una nota opcional "¿Qué tal ha ido?" antes del resumen.'],
  },
  {
    version: '0.17.0',
    en: ['Cardio & more → Import a run (GPX): the run your watch or running app recorded, with its distance, moving time, pace, climb and route; it joins the day\'s session and the recap image draws the route.', 'Sets still tracks nothing itself: no GPS, no screen kept on.'],
    es: ['Cardio y más → Importar carrera (GPX): la carrera que grabó el reloj o la app de correr, con distancia, tiempo en movimiento, ritmo, desnivel y recorrido; se une a la sesión del día y la imagen resumen dibuja el recorrido.', 'Sets sigue sin registrar nada por sí mismo: ni GPS ni pantalla encendida.'],
  },
  {
    version: '0.16.0',
    en: ['Lifts per rep: compound moves (3-phase supercurl ×3, arm superseries ×3, disc routine ×10) now count every lift in the kg totals; set it on any exercise in Edit.', 'Zottman Curl in Biceps, Divergent Shoulder Press in Shoulders; your curl-to-overhead, hammer-twist curl and narrow-bar pulldown named; the two seated rows stay apart.'],
    es: ['Levantamientos por rep: los movimientos compuestos (supercurl en 3 fases ×3, superserie de brazos ×3, rutina con disco ×10) cuentan ya cada levantamiento en los totales de kg; ajústalo en cualquier ejercicio desde Editar.', 'Curl Zottman en Bíceps, press de hombros divergente en Hombros; tu curl con elevación vertical, el curl con giro a martillo y el jalón con barra estrecha tienen nombre; los dos remos sentados siguen separados.'],
  },
  {
    version: '0.15.1',
    en: ['Your overhand curl that ends pressing the bar overhead is "Reverse Curl and Press" (it was read as a shrug).'],
    es: ['Tu curl prono que acaba empujando la barra sobre la cabeza es "Curl inverso y press sobre la cabeza" (se había leído como encogimiento).'],
  },
  {
    version: '0.15.0',
    en: ['Two new groups before the Kegels: Bodyweight (the seven-column chart) and Military Calisthenics (the 28- and 30-day challenges).', 'Kegels · Men and · Women: the pelvic-floor posters, bird dog to child\'s pose.', 'Every target now has at least 4 sets; your hand-made exercises got names in both languages and cues.'],
    es: ['Dos grupos nuevos antes de los Kegel: Peso corporal (la tabla de siete columnas) y Calistenia militar (los retos de 28 y 30 días).', 'Kegel · Hombres y · Mujeres: los pósteres de suelo pélvico, del perro de caza a la postura del niño.', 'Todos los objetivos tienen ya al menos 4 series; tus ejercicios hechos a mano tienen nombre en los dos idiomas e indicaciones.'],
  },
  {
    version: '0.14.0',
    en: ['Settings → Body weight: pull-ups, push-ups and other bodyweight sets now count in the kg totals.', 'The ✓ view shows the kg done so far, per exercise and in all.', 'Train with a partner: each set is logged for one of you, the summary and the recap image come out for both.'],
    es: ['Ajustes → Peso corporal: dominadas, flexiones y demás series a peso corporal cuentan ya en los totales de kg.', 'La vista ✓ muestra los kg hechos hasta ahora, por ejercicio y en total.', 'Entrenar en pareja: cada serie se anota para uno de los dos, el resumen y la imagen salen para ambos.'],
  },
  {
    version: '0.13.0',
    en: ['Settings → Share Sets: a QR code and the link, to pass the app on.', 'Back from the gym and off for a run? "Add to today\'s session" joins it to the session and remakes the image.'],
    es: ['Ajustes → Compartir Sets: un código QR y el enlace, para pasar la app.', '¿Del gimnasio a correr? "Añadir a la sesión de hoy" la suma a la sesión y rehace la imagen.'],
  },
  {
    version: '0.12.1',
    en: ['Burpees in Functional.', 'Core: lateral crunch (elbow to the opposite knee), scissor kicks, cross scissors.'],
    es: ['Burpees en Funcional.', 'Core: crunch lateral (codo a la rodilla contraria), tijeras, tijeras cruzadas.'],
  },
  {
    version: '0.12.0',
    en: ['This screen: after each update, what changed.'],
    es: ['Esta pantalla: tras cada actualización, qué ha cambiado.'],
  },
  {
    version: '0.11.0',
    en: ['Missing staples added to every main group (incline flyes, EZ curls, Arnold press, rows, hollow hold...).', 'Your Push-up Touch Superseries in the warm-up.', 'Pec Deck now reads "Pectoral Fly (Pec Deck)".'],
    es: ['Básicos que faltaban en cada grupo (aperturas inclinadas, curl con barra Z, press Arnold, remos, hollow...).', 'Tu superserie de flexiones y toques en el calentamiento.', 'La contractora se llama "Pectoral Fly (Pec Deck)".'],
  },
  {
    version: '0.10.1',
    en: ['A bundled run now counts towards the session\'s total time, also on the recap image.'],
    es: ['Una carrera añadida a la sesión cuenta ya en el tiempo total, también en la imagen.'],
  },
  {
    version: '0.10.0',
    en: ['Your Pecho group is the Chest group: built-in chest exercises join it.', 'Your gym additions got proper names, cues and links.'],
    es: ['Tu grupo Pecho es el de pecho: los ejercicios de pecho incluidos se suman a él.', 'Tus nuevos ejercicios del gimnasio tienen nombre, indicaciones y enlace.'],
  },
  {
    version: '0.9.0',
    en: ['Stopwatch in the top bar, digital or analog.', 'A title for the recap image ("Killer day").', 'Chest group; rest only during a session.'],
    es: ['Cronómetro en la barra superior, digital o analógico.', 'Un título para la imagen resumen ("Día bestial").', 'Grupo de pecho; descanso solo durante una sesión.'],
  },
]

/** -1, 0 or 1, comparing "major.minor.patch". */
export function compareVersions(a, b) {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number)
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) < (pb[i] ?? 0) ? -1 : 1
  return 0
}

/** Entries newer than `seen` and not newer than `current`, newest first, at most `max`. */
export const newSince = (seen, current, max = 3) =>
  CHANGELOG.filter(e => compareVersions(e.version, current) <= 0 && (!seen || compareVersions(e.version, seen) > 0)).slice(0, max)
