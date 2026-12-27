/**
 * 2026-12-27 (0.20.0): the user's hand-added gym exercises, named and described in EN and ES, now
 * part of the built-in library for everybody; plus what four gym posters and the Total Gym list had and it did not.
 * `curate-8` names them on the phone they came from (guarded by id + name; the user's own notes stay
 * as the last line of the description); the packs only append exercises a phone does not have yet.
 */
const yt = q => `https://www.youtube.com/results?search_query=${encodeURIComponent(q).replace(/%20/g, '+')}`
const both = (en, es) => `EN: ${en}\nES: ${es}`
const ex = (name, es, target, muscles, en, esDesc, search = `${name} proper form`) =>
  ({ name, names: { es }, ...target, muscles, desc: both(en, esDesc), link: yt(search) })
const reps = (n, extra = {}) => ({ sets: 4, reps: n, ...extra })
const side = { perSide: true }

/* ---------- hand-made before 0.20.0: already named by curate-1 to 7, here for fresh phones ---------- */

const CHEST_MINE = [
  ex('Convergent Press', 'Press convergente', reps(10, { kg: 40 }), ['chest', 'triceps', 'shoulders'],
    'Machine whose arms move towards each other as you press: press out and in, squeeze the chest at the end.',
    'Máquina cuyos brazos se juntan al empujar: empuja hacia delante y hacia dentro y aprieta el pecho al final.',
    'converging chest press machine proper form'),
  ex('One-arm Low-to-High Cable Fly', 'Cruce de polea de abajo arriba a un brazo', reps(8, { kg: 23, perSide: true }), ['chest', 'shoulders'],
    'Low cable, one arm: sweep the hand up and across to the opposite shoulder, control it back.',
    'Polea baja, un brazo: sube la mano en arco cruzando hacia el hombro contrario y vuelve controlado.',
    'single arm low to high cable fly'),
]
const BICEPS_MINE = [
  ex('Dumbbell Curl, top half (21s)', 'Curl con mancuerna, mitad superior (21)', reps(8, { kg: 10, perSide: true }), ['biceps'],
    'Upper arm held level in front, curl only from 90° up to the shoulder; the elbow does not move.',
    'Brazo en horizontal delante, sube solo desde 90° hasta el hombro; el codo no se mueve.'),
  ex('Dumbbell Curl, bottom half (21s)', 'Curl con mancuerna, mitad inferior (21)', reps(10, { kg: 8, perSide: true }), ['biceps'],
    'Arm hanging, curl from the bottom only up to 90° (forearm level), lower slowly.',
    'Brazo estirado, sube desde abajo solo hasta 90° (antebrazo en horizontal) y baja despacio.'),
  ex('Curl and Overhead Raise', 'Curl y elevación vertical', reps(10, { kg: 15, perSide: true }), ['biceps', 'shoulders'],
    'Dumbbell curl, then keep going: raise the arm straight up towards the ceiling until it is vertical; lower the same way.',
    'Curl con mancuerna y sigue subiendo: eleva el brazo en vertical hacia el techo hasta estirarlo; baja igual.',
    'dumbbell curl to overhead raise'),
  ex('Curl with Wrist Twist', 'Curl con giro a martillo', reps(12, { perSide: true }), ['biceps', 'forearms'],
    'Curl up with the palm up; halfway down turn the hand to a hammer grip (thumb up) and finish lowering that way.',
    'Sube con la palma arriba; a mitad de la bajada gira la mano a agarre martillo (pulgar arriba) y termina de bajar así.',
    'dumbbell curl twist to hammer grip'),
]
const TRICEPS_MINE = [
  ex('One-arm Overhead Tricep Extension', 'Extensión de tríceps a una mano sobre la cabeza', reps(10, { kg: 10, perSide: true }), ['triceps'],
    'Dumbbell overhead in one hand, upper arm by the ear, lower behind the head bending only the elbow, extend back up.',
    'Mancuerna sobre la cabeza con una mano, brazo junto a la oreja, baja por detrás doblando solo el codo y extiende.'),
  ex('Seated Dip Machine', 'Fondos en máquina sentado', reps(12, { kg: 64 }), ['triceps'],
    'Seated dip machine: elbows back, press the handles down until the arms are straight, come back up slowly.',
    'Máquina de fondos sentado: codos atrás, empuja los agarres hacia abajo hasta estirar los brazos y sube despacio.',
    'seated dip machine proper form'),
  ex('Overhead Cable Tricep Extension', 'Extensión de tríceps sobre la cabeza en polea', reps(10, { kg: 36 }), ['triceps'],
    'Facing away from the cable, rope behind the head, extend the arms forward; the elbows stay high.',
    'De espaldas a la polea, cuerda detrás de la cabeza, extiende los brazos hacia delante; los codos se quedan arriba.'),
]
const SHOULDERS_MINE = [
  ex('Military Press', 'Press militar', reps(10, { kg: 10 }), ['shoulders', 'triceps'],
    'Standing, feet together, glutes and core tight, press the weight straight overhead, head through at the top.',
    'De pie, pies juntos, glúteos y abdomen firmes, empuja el peso en vertical sobre la cabeza y mete la cabeza arriba.'),
  ex('Shoulder Press', 'Press de hombros', reps(12, { kg: 27 }), ['shoulders', 'triceps'],
    'Seated machine, handles at shoulder height, press up without arching the lower back, lower under control.',
    'Máquina sentado, agarres a la altura de los hombros, empuja hacia arriba sin arquear la zona lumbar y baja controlando.',
    'machine shoulder press proper form'),
  ex('Reverse Pec Deck', 'Contractora inversa (deltoides posterior)', reps(10, { kg: 45 }), ['shoulders', 'back'],
    'On the pec deck facing the pad, arms almost straight, open them back to shoulder height.',
    'En la contractora mirando al respaldo, brazos casi rectos, ábrelos hacia atrás a la altura de los hombros.'),
]
const LEGS_MINE = [
  ex('Bulgarian Split Squat', 'Sentadilla búlgara', reps(10, { kg: 12.5, perSide: true }), ['quads', 'glutes'],
    'Rear foot on a bench, front shin near vertical, lower straight down until the back knee nears the floor.',
    'Pie de atrás en un banco, tibia delantera casi vertical, baja en vertical hasta que la rodilla de atrás casi toque el suelo.'),
  ex('Abductor', 'Abductor', reps(10, { kg: 39 }), ['pelvicFloor'],
    'Hip abductor machine: knees against the pads, open the legs against the weight, close slowly.',
    'Máquina de abductores: rodillas contra las almohadillas, abre las piernas contra el peso y cierra despacio.',
    'hip abduction machine proper form'),
]
const BACK_MINE = [
  ex('Close-grip Lat Pulldown', 'Jalón al pecho agarre estrecho', reps(12, { kg: 52 }), ['back', 'biceps'],
    'Close or neutral grip, pull to the upper chest, keep the torso still.',
    'Agarre estrecho o neutro, lleva la barra a la parte alta del pecho sin balancear el torso.'),
  ex('Iso-lateral Lat Pulldown', 'Jalón al pecho divergente', reps(12, { kg: 52, perSide: true }), ['back', 'biceps'],
    'Machine with independent handles: pull each one down to the upper chest, elbows down and back.',
    'Máquina con agarres independientes: lleva cada uno a la parte alta del pecho, codos abajo y atrás.'),
  ex('Iso-lateral Seated Row', 'Remo sentado isolateral', reps(12, { kg: 50 }), ['back', 'biceps'],
    'Machine with independent handles, chest on the pad, row each handle back and squeeze the shoulder blades.',
    'Máquina con agarres independientes, pecho apoyado, tira de cada agarre hacia atrás y junta las escápulas.'),
  ex('Diverging Seated Row', 'Remo sentado divergente', reps(10, { kg: 36 }), ['back'],
    'Iso-lateral row machine: chest on the pad, pull both handles back and out, squeeze.',
    'Máquina de remo iso-lateral: pecho en el apoyo, tira de los dos agarres atrás y hacia fuera, aprieta.',
    'iso lateral row machine proper form'),
  ex('Straight-arm Pulldown (narrow bar)', 'Jalón con brazos rectos (barra estrecha)', reps(15, { kg: 40 }), ['back', 'core'],
    'Knees bent about 40°, grab the high narrow bar overhead with straight arms and sweep it in an arc down to the lower thighs, just above the knees; back up under control.',
    'Rodillas flexionadas unos 40°, agarra la barra estrecha alta con los brazos estirados y bájala en arco hasta la parte baja de los muslos, justo sobre las rodillas; vuelve controlado.',
    'straight arm pulldown proper form'),
  ex('Back Extension Machine', 'Extensión lumbar en máquina', reps(12, { kg: 73 }), ['back', 'glutes'],
    'Seated, pad on the upper back, extend from the hips under control, do not overarch.',
    'Sentado, rodillo en la parte alta de la espalda, extiende desde la cadera de forma controlada sin hiperextender.'),
]
const FOREARMS_MINE = [
  ex('Reverse Curl', 'Curl inverso', reps(12, { kg: 20 }), ['forearms', 'biceps'],
    'Overhand grip, elbows at your sides, curl the bar up and lower slowly; forearms and brachialis.',
    'Agarre prono, codos pegados, sube la barra y baja despacio; antebrazos y braquial.',
    'reverse curl proper form'),
  ex('Reverse Curl and Press', 'Curl inverso y press sobre la cabeza', reps(8, { kg: 25 }), ['forearms', 'biceps', 'shoulders', 'triceps'],
    'Overhand grip: curl the bar up to the chin for the forearms, then press it straight overhead to full arm length; lower the same way. To add the triceps, lower it behind the neck before pressing back up.',
    'Agarre prono: sube la barra en curl hasta la barbilla para los antebrazos y luego empújala en vertical hasta estirar los brazos; baja igual. Para sumar tríceps, bájala por detrás de la nuca antes de volver a empujar.',
    'reverse curl to overhead press barbell'),
  ex('Cross-body Hammer Curl', 'Curl martillo cruzado', reps(8, { kg: 10, perSide: true }), ['biceps', 'forearms'],
    'Neutral grip, curl the dumbbell across the body towards the opposite shoulder.',
    'Agarre neutro, sube la mancuerna cruzando hacia el hombro contrario.'),
  ex('Seated Barbell Wrist Curl', 'Curl de muñeca sentado con barra', reps(12, { kg: 25 }), ['forearms'],
    'Forearms on the thighs, palms up, curl the bar with the wrists only.',
    'Antebrazos sobre los muslos, palmas arriba, sube la barra solo con las muñecas.'),
  ex('Wrist Roller', 'Rodillo de muñecas', reps(25, { kg: 8 }), ['forearms'],
    'Arms out at shoulder height, roll the weight up by twisting the wrists, then down slowly.',
    'Brazos al frente a la altura de los hombros, enrolla el peso girando las muñecas y desenróllalo despacio.'),
  ex('One-arm Cable Full Extension', 'Extensión completa en polea a una mano', reps(15, { kg: 15 }), ['forearms', 'triceps'],
    'Standing at a cable with a single handle, arm by your side, elbow bent and hand up as if saluting; extend through about 180° until the whole arm hangs by your body. Like a tricep pushdown, but felt in the forearm.',
    'De pie frente a la polea con un agarre, brazo pegado al costado, codo flexionado y la mano arriba como en un saludo; extiende unos 180° hasta que todo el brazo quede junto al cuerpo. Como un tríceps en polea, pero se nota en el antebrazo.',
    'one arm cable pushdown full range'),
]
const KETTLEBELL_MINE = [
  ex('Kettlebell Delt Raise', 'Elevación de deltoides con kettlebell', reps(10, { kg: 16, perSide: true }), ['shoulders'],
    'Kettlebell in one hand, raise it out to shoulder height with a soft elbow, lower under control.',
    'Kettlebell en una mano, elévala hasta la altura del hombro con el codo suave y baja controlando.'),
]
const FUNCTIONAL_MINE = [
  ex('Mike Tyson Push ups', 'Flexiones Mike Tyson', reps(15), ['chest', 'shoulders', 'triceps', 'core'],
    'From a high plank with hips raised, dive down and forward into a push-up, then press back up to the start.',
    'Desde plancha alta con la cadera elevada, baja en picado hacia delante a una flexión y vuelve empujando al inicio.'),
]

/* ---------- hand-made since 0.16.0: [id and name on the user's phone, exercise] ---------- */

const NEW = {
  verticalPress: ex('Vertical Chest Press', 'Press de pecho vertical', reps(10, { kg: 30 }), ['chest', 'triceps', 'shoulders'],
    'Seated upright at the machine, handles at mid-chest, shoulder blades back; press forward until the arms are almost straight, return slowly.',
    'Sentado erguido en la máquina, agarres a media altura del pecho, escápulas atrás; empuja al frente hasta casi estirar los brazos y vuelve despacio.',
    'vertical chest press machine proper form'),
  inclineBar: ex('Incline Bench Press', 'Press inclinado con barra', reps(10, { kg: 30 }), ['chest', 'shoulders', 'triceps'],
    'Bench at 30°, bar to the upper chest, elbows at about 45°, press up over the shoulders.',
    'Banco a 30°, barra a la parte alta del pecho, codos a unos 45°, empuja hasta que quede sobre los hombros.'),
  inclineDumbbell: ex('Incline Dumbbell Press', 'Press inclinado con mancuernas', reps(10, { kg: 20 }), ['chest', 'shoulders', 'triceps'],
    'Bench at 30°, dumbbells beside the upper chest, press up and slightly together, lower to a stretch.',
    'Banco a 30°, mancuernas a los lados del pecho superior, empuja arriba juntándolas un poco y baja hasta notar el estiramiento.'),
  curlArnold: ex('Curl to Arnold Press', 'Curl y press Arnold', reps(10, { kg: 10, ...side }), ['biceps', 'shoulders', 'triceps'],
    'Curl the dumbbell to the shoulder, palm facing you; keep going, turning the palm out as you press overhead. Reverse the whole path on the way down.',
    'Sube la mancuerna en curl hasta el hombro con la palma hacia ti; sigue girando la palma hacia fuera mientras empujas sobre la cabeza. Baja por el mismo camino.'),
  seatedCurl: ex('Seated Dumbbell Curl', 'Curl sentado con mancuernas', reps(8, { kg: 12, ...side }), ['biceps'],
    'Seated upright, arms hanging, elbows at your sides; curl without swinging the torso, lower slowly.',
    'Sentado erguido, brazos colgando, codos pegados; sube sin balancear el torso y baja despacio.'),
  superCurl: ex('Super-concentrated Curl', 'Curl superconcentrado', reps(2, { kg: 20, ...side }), ['biceps'],
    'Heavy dumbbells to failure: arms hanging at your sides, lift with full concentration as high as you can, even if it is only part of the way; lower slowly.',
    'Mancuernas pesadas al fallo: brazos caídos a los lados, levanta con toda la concentración hasta donde puedas, aunque sea solo parte del recorrido; baja despacio.',
    'heavy dumbbell curl to failure partial reps'),
  barDown: ex('Straight-bar Pushdown', 'Extensión en polea con barra recta', reps(10, { kg: 40 }), ['triceps', 'forearms'],
    'High pulley, straight bar, overhand grip, bar starting high; elbows at your sides, push down moving only the forearms until the arms are straight.',
    'Polea alta, barra recta, agarre prono, empezando arriba; codos pegados, empuja hacia abajo moviendo solo los antebrazos hasta estirar los brazos.'),
  chinPress: ex('Barbell Press from the Chin', 'Press con barra desde el mentón', reps(8, { kg: 30 }), ['shoulders', 'triceps'],
    'Standing, overhand grip, bar at chin height; press it overhead until the arms are straight, lower back to the chin.',
    'De pie, agarre prono, barra a la altura del mentón; empújala sobre la cabeza hasta estirar los brazos y baja otra vez al mentón.',
    'standing barbell overhead press proper form'),
  landminePress: ex('One-arm Landmine Press', 'Press landmine a un brazo', reps(10, { kg: 10, ...side }), ['shoulders', 'chest', 'triceps'],
    'One end of the bar anchored, the other in one hand at the shoulder, one foot forward; press up and forward along the arc of the bar, ribs down, lower slowly. 10 per arm, switching the front leg.',
    'Un extremo de la barra anclado y el otro en una mano a la altura del hombro, un pie adelantado; empuja arriba y al frente siguiendo el arco de la barra, costillas abajo, y baja despacio. 10 por brazo, cambiando la pierna de delante.'),
  lateralMachine: ex('Machine Lateral Raise', 'Elevación lateral en máquina', reps(8, { kg: 32 }), ['shoulders'],
    'Seated, pads against the outer arms, elbows bent; raise to shoulder height without shrugging, lower slowly.',
    'Sentado, almohadillas en la cara externa de los brazos, codos flexionados; sube hasta la altura de los hombros sin encogerlos y baja despacio.',
    'seated lateral raise machine proper form'),
  cableUpright: ex('Cable Upright Row', 'Remo al mentón en polea', reps(10, { kg: 20 }), ['shoulders', 'back'],
    'Low pulley with a bar, overhand grip; pull it up close to the body to chest height, elbows leading, lower under control.',
    'Polea baja con barra, agarre prono; súbela pegada al cuerpo hasta la altura del pecho guiando con los codos y baja controlando.'),
  cableFront: ex('One-arm Cable Front Raise', 'Elevación frontal en polea a un brazo', reps(8, { kg: 10, ...side }), ['shoulders', 'chest'],
    'Low pulley, one hand, arm hanging; raise it in front, almost straight, to just above shoulder height (about 110°), lower slowly.',
    'Polea baja, una mano, brazo caído; súbelo al frente, casi recto, hasta algo por encima del hombro (unos 110°) y baja despacio.'),
  adductor: ex('Adductor', 'Aductor', reps(10, { kg: 32 }), ['pelvicFloor'],
    'Hip adductor machine: pads on the inner thighs, close the legs against the weight, open slowly.',
    'Máquina de aductores: almohadillas en la cara interna de los muslos, cierra las piernas contra el peso y abre despacio.',
    'hip adduction machine proper form'),
  perfectSquat: ex('Perfect Squat Machine', 'Sentadilla en máquina Perfect Squat', reps(10, { kg: 50 }), ['quads', 'glutes'],
    'Squat machine: back and shoulders on the pads, feet shoulder-width; lower under control to about parallel, drive up through the whole foot.',
    'Máquina de sentadilla: espalda y hombros en las almohadillas, pies al ancho de hombros; baja controlando hasta más o menos paralelo y sube empujando con todo el pie.',
    'perfect squat machine'),
  pressCalf: ex('Leg Press Calf Raise', 'Elevación de gemelos en prensa', reps(15, { kg: 80 }), ['calves'],
    'On the leg press, balls of the feet on the lower edge of the platform, legs almost straight; push with the toes, pause, lower to a full stretch.',
    'En la prensa, puntas de los pies en el borde inferior de la plataforma, piernas casi rectas; empuja con las puntas, pausa y baja hasta estirar del todo.'),
  landmineRow: ex('Landmine Row', 'Remo en punta', reps(10, { kg: 20 }), ['back', 'biceps'],
    'One end of the bar anchored to the floor, stand over it with a flat back; pull the loaded end to the chest, squeeze the shoulder blades, lower slowly.',
    'Un extremo de la barra anclado al suelo, de pie sobre ella con la espalda recta; lleva el extremo cargado al pecho, junta las escápulas y baja despacio.'),
  highRow: ex('High Row', 'Remo alto', reps(10, { kg: 40, ...side }), ['back', 'biceps'],
    'Machine with the handles above you: pull down and back towards the upper ribs, elbows close, squeeze the shoulder blades, return slowly.',
    'Máquina con los agarres por encima: tira hacia abajo y atrás hasta la parte alta de las costillas, codos cerca del cuerpo, junta las escápulas y vuelve despacio.',
    'high row machine proper form'),
  weightedExtension: ex('Weighted Back Extension', 'Extensión lumbar en banco con peso', reps(10, { kg: 10 }), ['back', 'glutes', 'hamstrings'],
    'On the back extension bench, plate held at the chest; bend at the hips with a flat back, come up until the body is in line, no further.',
    'En el banco de lumbares, con un disco en el pecho; flexiona desde la cadera con la espalda recta y sube hasta alinear el cuerpo, sin pasarte.'),
  pushdownOver: ex('One-arm Cable Pushdown (overhand)', 'Extensión en polea a una mano (agarre prono)', reps(10, { kg: 7, ...side }), ['triceps', 'forearms'],
    'High pulley, single handle, palm down; elbow at your side, extend the arm down until straight, return slowly.',
    'Polea alta, agarre individual, palma hacia abajo; codo pegado, extiende el brazo hacia abajo hasta estirarlo y vuelve despacio.',
    'one arm cable tricep pushdown overhand grip'),
  pushdownUnder: ex('One-arm Cable Pushdown (underhand)', 'Extensión en polea a una mano (agarre supino)', reps(10, { kg: 7, ...side }), ['triceps', 'forearms'],
    'High pulley, single handle, palm up; elbow at your side, extend the arm down until straight, return slowly.',
    'Polea alta, agarre individual, palma hacia arriba; codo pegado, extiende el brazo hacia abajo hasta estirarlo y vuelve despacio.',
    'one arm cable tricep pushdown reverse grip'),
  coilPress: ex('Coil Landmine Press', 'Press landmine con giro (coil)', reps(8, { kg: 15, ...side }), ['shoulders', 'core', 'glutes'],
    'Bar anchored at one end, staggered stance, loaded end near the hip and chest. Coil: crouch and side-bend a little to load the hip and obliques, as before an uppercut. Drive through the floor, extend the hip, pivot the back foot and punch the bar up and forward along its arc, ribs down; guide it back to the coil.',
    'Barra anclada por un extremo, un pie adelantado, el extremo cargado cerca de la cadera y el pecho. Carga: agáchate e inclínate un poco de lado para cargar la cadera y los oblicuos, como antes de un gancho. Empuja el suelo, extiende la cadera, pivota el pie de atrás y lanza la barra arriba y al frente siguiendo su arco, costillas abajo; guíala de vuelta a la posición de carga.',
    'coil landmine press'),
  commando: ex('Commando Pull ups', 'Dominadas comando', reps(8), ['back', 'biceps', 'core'],
    'Side-on to the bar, hands one in front of the other, palms facing each other; pull up taking the head to one side of the bar, then to the other on the next rep.',
    'De lado a la barra, una mano delante de la otra, palmas enfrentadas; sube llevando la cabeza a un lado de la barra y, en la siguiente repetición, al otro.'),
}

/* ---------- from the posters (Chest & Triceps, Back & Biceps, Legs, Arms) and the user's answers ---------- */

const WEIGHTED_PUSH_UPS = ex('Weighted Push ups', 'Flexiones con peso', reps(10, { kg: 10 }), ['chest', 'triceps', 'shoulders', 'core'],
  'Push-up with a plate on the upper back; body straight, chest close to the floor, press up. Have someone place the plate.',
  'Flexión con un disco en la parte alta de la espalda; cuerpo recto, pecho cerca del suelo y empuja. Que alguien te coloque el disco.')
const INCLINE_MACHINE = ex('Incline Chest Press Machine', 'Press inclinado en máquina', reps(10, { kg: 30 }), ['chest', 'shoulders', 'triceps'],
  'Seat set so the handles start at the upper chest; press up and forward, shoulder blades on the pad, return slowly.',
  'Asiento regulado para que los agarres queden en la parte alta del pecho; empuja arriba y al frente con las escápulas en el respaldo y vuelve despacio.')
const SUMO_DEADLIFT = ex('Sumo Deadlift', 'Peso muerto sumo', reps(8, { kg: 60 }), ['glutes', 'hamstrings', 'quads', 'back'],
  'Wide stance, toes out, hands inside the knees; chest up, push the floor away with the bar close to the legs, stand tall.',
  'Piernas muy abiertas, puntas hacia fuera, manos por dentro de las rodillas; pecho alto, empuja el suelo con la barra pegada a las piernas hasta quedar erguido.')
const ARM_CURLS = [
  ex('Rope Hammer Curl', 'Curl martillo con cuerda', reps(12, { kg: 15 }), ['biceps', 'forearms'],
    'Low pulley with a rope, palms facing each other; elbows at your sides, curl up, squeeze, lower slowly.',
    'Polea baja con cuerda, palmas enfrentadas; codos pegados, sube, aprieta y baja despacio.'),
  ex('One-arm Cable Curl', 'Curl en polea a una mano', reps(12, { kg: 7, ...side }), ['biceps'],
    'Low pulley, single handle, palm up; elbow still, curl to the shoulder, lower slowly under constant tension.',
    'Polea baja, agarre individual, palma arriba; codo quieto, sube hasta el hombro y baja despacio con tensión constante.'),
  ex('Alternating Dumbbell Curl', 'Curl alterno con mancuernas', reps(10, { kg: 10, ...side }), ['biceps'],
    'Standing, a dumbbell in each hand; curl one arm while the other hangs, palm up, no swinging, then switch.',
    'De pie, una mancuerna en cada mano; sube un brazo mientras el otro cuelga, palma arriba, sin balanceo, y cambia.'),
]
const REVERSE_CURLS = [
  ex('One-arm Cable Reverse Curl', 'Curl inverso en polea a una mano', reps(12, { kg: 7, ...side }), ['forearms', 'biceps'],
    'Low pulley, single handle, palm down; elbow at your side, wrist straight, curl up and lower slowly.',
    'Polea baja, agarre individual, palma hacia abajo; codo pegado, muñeca recta, sube y baja despacio.'),
  ex('One-arm Dumbbell Reverse Curl', 'Curl inverso con mancuerna a una mano', reps(12, { kg: 6, ...side }), ['forearms', 'biceps'],
    'Dumbbell held palm down; elbow at your side, wrist straight, curl up and lower slowly.',
    'Mancuerna con la palma hacia abajo; codo pegado, muñeca recta, sube y baja despacio.'),
]

/* ---------- gym versions of what the Total Gym list had and the library did not (the moves tied to its sliding board are left out) ---------- */

const MORE = {
  chest: [
    ex('Wide-grip Bench Press', 'Press de banca agarre ancho', reps(8, { kg: 40 }), ['chest', 'shoulders'],
      'Hands a palm wider than usual on the bar, shoulder blades pinched, bar to mid-chest, press up; go lighter than on the normal bench press.',
      'Manos un palmo más abiertas de lo normal, escápulas juntas, barra al centro del pecho y empuja; usa menos peso que en el press de banca normal.'),
    ex('Reverse-grip Bench Press', 'Press de banca agarre inverso', reps(8, { kg: 30 }), ['chest', 'triceps', 'shoulders'],
      'Palms towards your face, thumbs around the bar, bar to the lower chest with the elbows close, press up. Use a spotter.',
      'Palmas hacia la cara, pulgares rodeando la barra, barra a la parte baja del pecho con los codos cerca y empuja. Con ayudante.'),
    ex('Neutral-grip Dumbbell Press', 'Press con mancuernas agarre neutro', reps(10, { kg: 16 }), ['chest', 'triceps'],
      'On a flat bench, palms facing each other, elbows close to the body; press up, lower slowly.',
      'En banco plano, palmas enfrentadas, codos cerca del cuerpo; empuja arriba y baja despacio.'),
    ex('Decline Dumbbell Fly', 'Aperturas declinadas con mancuernas', reps(12, { kg: 10 }), ['chest'],
      'On a decline bench, slight bend in the elbows, open wide to a stretch, close as if hugging.',
      'En banco declinado, codos algo flexionados, abre hasta notar el estiramiento y cierra como un abrazo.'),
    ex('One-arm Cable Chest Press', 'Press de pecho en polea a un brazo', reps(10, { kg: 15, ...side }), ['chest', 'triceps', 'core'],
      'Back to a cable at chest height, staggered stance; press the handle forward without letting the torso turn, return slowly.',
      'De espaldas a una polea a la altura del pecho, un pie adelantado; empuja el agarre al frente sin que gire el torso y vuelve despacio.'),
    ex('One-arm Cable Fly', 'Apertura en polea a un brazo', reps(12, { kg: 8, ...side }), ['chest'],
      'Cable at chest height, arm out to the side almost straight; sweep the hand to the front of the chest, return slowly.',
      'Polea a la altura del pecho, brazo al lado casi recto; lleva la mano en arco hasta delante del pecho y vuelve despacio.'),
  ],
  biceps: [
    ex('High Cable Curl', 'Curl en polea alta', reps(12, { kg: 10 }), ['biceps'],
      'Between two high pulleys, arms out to the sides at shoulder height, palms up; curl the hands towards the head, upper arms still.',
      'Entre dos poleas altas, brazos en cruz a la altura de los hombros, palmas arriba; lleva las manos hacia la cabeza sin mover los brazos.',
      'overhead cable curl proper form'),
    ex('Lying Cable Curl', 'Curl en polea tumbado', reps(12, { kg: 15 }), ['biceps'],
      'On your back, feet towards the low pulley, bar held with straight arms by the thighs; curl with the elbows on the floor, no swinging possible.',
      'Boca arriba, pies hacia la polea baja, barra junto a los muslos con los brazos estirados; sube con los codos en el suelo, sin balanceo posible.'),
  ],
  triceps: [
    ex('Reverse-grip Pushdown', 'Extensión de tríceps en polea agarre inverso', reps(12, { kg: 15 }), ['triceps', 'forearms'],
      'High pulley, straight bar, palms up; elbows at your sides, extend down until the arms are straight, return slowly.',
      'Polea alta, barra recta, palmas hacia arriba; codos pegados, extiende hacia abajo hasta estirar los brazos y vuelve despacio.',
      'reverse grip tricep pushdown proper form'),
    ex('Cross-body Cable Tricep Extension', 'Extensión de tríceps cruzada en polea', reps(12, { kg: 7, ...side }), ['triceps'],
      'Side-on to a high pulley, hand starting at the opposite shoulder; extend the arm down and out across the body, elbow still.',
      'De lado a la polea alta, la mano empieza en el hombro contrario; extiende el brazo hacia abajo y hacia fuera cruzando el cuerpo, codo quieto.'),
  ],
  shoulders: [
    ex('One-arm Cable Rear Delt Fly', 'Pájaro en polea a un brazo', reps(12, { kg: 5, ...side }), ['shoulders', 'back'],
      'Cable at shoulder height, arm across the chest; open it out and back almost straight until in line with the shoulders, return slowly.',
      'Polea a la altura del hombro, brazo cruzado delante del pecho; ábrelo hacia fuera y atrás casi recto hasta la línea de los hombros y vuelve despacio.'),
  ],
  legs: [
    ex('Lateral Lunge', 'Zancada lateral', reps(10, side), ['quads', 'glutes'],
      'Big step to the side, sit back over that leg with the other one straight, push back to the centre.',
      'Paso largo hacia un lado, siéntate sobre esa pierna con la otra recta y empuja para volver al centro.'),
    ex('Jump Lunges', 'Zancadas con salto', reps(10, side), ['quads', 'glutes', 'calves'],
      'From a lunge, jump and switch legs in the air, land softly and go straight into the next one.',
      'Desde la zancada, salta y cambia de pierna en el aire, cae suave y enlaza con la siguiente.'),
    ex('Sumo Squat', 'Sentadilla sumo', reps(12, { kg: 16 }), ['glutes', 'quads'],
      'Wide stance, toes out, weight held between the legs; knees follow the toes, torso upright, down to parallel and up.',
      'Piernas muy abiertas, puntas hacia fuera, el peso entre las piernas; rodillas en la línea de los pies, torso erguido, baja a paralelo y sube.'),
    ex('Single-leg Calf Raise', 'Elevación de gemelo a una pierna', reps(12, side), ['calves'],
      'Ball of one foot on a step, hand on a support; heel down to a full stretch, rise as high as you can, pause.',
      'La punta de un pie en un escalón, una mano apoyada; talón abajo hasta estirar del todo, sube lo máximo y haz una pausa.'),
    ex('Cable Glute Kickback', 'Patada de glúteo en polea', reps(12, { kg: 7, ...side }), ['glutes', 'hamstrings'],
      'Ankle strap on the low pulley, holding on, torso slightly forward; take the leg back without arching the lower back, return slowly.',
      'Tobillera en la polea baja, agarrado, torso algo inclinado; lleva la pierna atrás sin arquear la zona lumbar y vuelve despacio.'),
    ex('Lying Hip Adduction', 'Aducción de cadera tumbado', reps(15, side), ['pelvicFloor'],
      'On your side, top leg crossed in front with the foot on the floor; lift the straight bottom leg, pause, lower slowly.',
      'De lado, la pierna de arriba cruzada por delante con el pie en el suelo; sube la de abajo recta, pausa y baja despacio.',
      'side lying hip adduction proper form'),
  ],
  back: [
    ex('Reverse-grip Lat Pulldown', 'Jalón al pecho agarre supino', reps(10, { kg: 45 }), ['back', 'biceps'],
      'Palms towards you, hands shoulder-width; pull the bar to the upper chest, elbows close to the body, return slowly.',
      'Palmas hacia ti, manos al ancho de hombros; lleva la barra a la parte alta del pecho, codos cerca del cuerpo, y vuelve despacio.'),
    ex('One-arm Lat Pulldown', 'Jalón al pecho a una mano', reps(10, { kg: 20, ...side }), ['back', 'biceps'],
      'Kneeling or seated under a high pulley, single handle; pull the elbow down to your side, long stretch on the way up.',
      'De rodillas o sentado bajo la polea alta, agarre individual; lleva el codo hacia el costado y estira bien al subir.'),
    ex('One-arm Cable Row', 'Remo en polea a una mano', reps(10, { kg: 20, ...side }), ['back', 'biceps'],
      'Single handle, torso still; pull it to the waist with the elbow close, squeeze the shoulder blade, return slowly.',
      'Agarre individual, torso quieto; llévalo a la cintura con el codo cerca, aprieta la escápula y vuelve despacio.'),
    ex('Reverse-grip Barbell Row', 'Remo con barra agarre supino', reps(8, { kg: 40 }), ['back', 'biceps'],
      'Hinged over with a flat back, palms forward; row the bar to the navel, elbows close, lower slowly.',
      'Inclinado con la espalda recta, palmas al frente; lleva la barra al ombligo, codos cerca del cuerpo, y baja despacio.'),
  ],
  core: [
    ex('Decline Sit-ups', 'Abdominales en banco declinado', reps(15), ['core'],
      'Feet hooked at the top of a decline bench; come all the way up without pulling on the neck, lower slowly.',
      'Pies sujetos en la parte alta del banco declinado; sube del todo sin tirar del cuello y baja despacio.'),
    ex('Kneeling Cable Twist', 'Giro en polea de rodillas', reps(12, { kg: 10, ...side }), ['core'],
      'Kneeling side-on to a cable at chest height, both hands on the handle, arms almost straight; turn the torso away from the pulley, hips still.',
      'De rodillas, de lado a una polea a la altura del pecho, las dos manos en el agarre y los brazos casi rectos; gira el torso alejándote de la polea, cadera quieta.'),
  ],
  forearms: [
    ex('Seated Barbell Reverse Wrist Curl', 'Curl de muñeca inverso sentado con barra', reps(12, { kg: 10 }), ['forearms'],
      'Forearms on the thighs, palms down, lift the bar with the wrists only; use much less weight than palms up.',
      'Antebrazos sobre los muslos, palmas hacia abajo, sube la barra solo con las muñecas; con mucho menos peso que con las palmas arriba.'),
    ex('Preacher Reverse Curl', 'Curl inverso en banco Scott', reps(10, { kg: 15 }), ['forearms', 'biceps'],
      'Upper arms on the preacher pad, palms down, curl up with straight wrists, lower slowly.',
      'Brazos sobre el banco Scott, palmas hacia abajo, sube con las muñecas rectas y baja despacio.'),
  ],
}

/* ---------- landmine: the user's Landmine Complex sheet (core, lower body, upper body), three staples, and the ones above ---------- */

const LANDMINE = [
  // core
  ex('Landmine Twist', 'Giro de oblicuos con landmine', reps(10, { kg: 10, ...side }), ['core', 'shoulders'],
    'Standing, end of the bar in both hands at face height, arms almost straight; take it in an arc to one hip and then to the other, turning with the torso, slow and controlled.',
    'De pie, el extremo de la barra en las dos manos a la altura de la cara, brazos casi rectos; llévalo en arco a una cadera y luego a la otra girando el torso, lento y controlado.'),
  ex('Landmine Plank Roll-out', 'Plancha con rodada en landmine', reps(5, side), ['core', 'shoulders'],
    'High plank, one hand on the end of the bar; roll it away from you without the hips turning or dropping, roll it back; then the other hand.',
    'Plancha alta, una mano sobre el extremo de la barra; hazla rodar alejándola sin que la cadera gire ni caiga y vuelve; luego la otra mano.',
    'landmine plank rollout'),
  ex('Landmine Russian Twist', 'Giro ruso con landmine', reps(10, { kg: 5, ...side }), ['core'],
    'Seated, knees bent, torso leaning back, end of the bar in both hands; take it from one side to the other in an arc, turning the torso.',
    'Sentado, rodillas flexionadas, torso inclinado atrás, el extremo de la barra en las dos manos; llévalo de un lado a otro en arco girando el torso.'),
  ex('Landmine Straight-arm Sit-up', 'Abdominales con landmine y brazos rectos', reps(10, { kg: 5 }), ['core', 'shoulders'],
    'On your back, knees bent, end of the bar held over the chest with straight arms; sit up keeping the arms straight, lower slowly.',
    'Boca arriba, rodillas flexionadas, el extremo de la barra sobre el pecho con los brazos rectos; sube hasta sentarte sin doblar los brazos y baja despacio.',
    'landmine sit up'),
  // lower body
  ex('Landmine Squat', 'Sentadilla con landmine', reps(10, { kg: 20 }), ['quads', 'glutes', 'core'],
    'End of the bar in both hands at the chest, feet shoulder-width; sit down between the knees with the chest up, drive back up.',
    'El extremo de la barra en las dos manos al pecho, pies al ancho de hombros; baja entre las rodillas con el pecho alto y sube empujando.'),
  ex('Landmine Reverse Lunge', 'Zancada hacia atrás con landmine', reps(10, { kg: 10, ...side }), ['quads', 'glutes'],
    'End of the bar at the chest; step back, lower the back knee to just off the floor, push through the front foot to stand. All the reps on one leg, then the other.',
    'El extremo de la barra al pecho; da un paso atrás, baja la rodilla de atrás hasta casi tocar el suelo y sube empujando con el pie de delante. Todas las repeticiones con una pierna y luego con la otra.'),
  ex('Landmine Single-leg RDL', 'Peso muerto rumano a una pierna con landmine', reps(10, { kg: 10, ...side }), ['hamstrings', 'glutes', 'back'],
    'Standing on one leg, knee soft, end of the bar in the hands; hinge at the hip with a flat back as the free leg goes back, stand up squeezing the glute.',
    'Sobre una pierna, rodilla algo flexionada, el extremo de la barra en las manos; inclínate desde la cadera con la espalda recta mientras la otra pierna va atrás y sube apretando el glúteo.',
    'landmine single leg romanian deadlift'),
  ex('Landmine Lateral Lunge', 'Zancada lateral con landmine', reps(10, { kg: 10, ...side }), ['quads', 'glutes'],
    'End of the bar at the chest; big step to one side, sit back over that leg with the other straight, push back and go to the other side.',
    'El extremo de la barra al pecho; paso largo a un lado, siéntate sobre esa pierna con la otra recta, empuja para volver y ve al otro lado.'),
  // upper body
  'One-arm Landmine Press',
  ex('One-arm Landmine Row', 'Remo landmine a un brazo', reps(10, { kg: 15, ...side }), ['back', 'biceps'],
    'Beside the bar, hinged over with a flat back, end of the bar in one hand; pull it to the hip with the elbow close, squeeze, lower slowly.',
    'Al lado de la barra, inclinado con la espalda recta, el extremo en una mano; llévalo a la cadera con el codo cerca, aprieta y baja despacio.'),
  ex('Landmine Push-up Reach', 'Flexión con alcance en landmine', reps(5, side), ['chest', 'triceps', 'core'],
    'Push-up with one hand on the end of the bar; at the top roll the bar forward reaching with that arm, hips level, roll it back and repeat; then the other hand.',
    'Flexión con una mano sobre el extremo de la barra; arriba, hazla rodar hacia delante alargando ese brazo con la cadera nivelada, vuelve y repite; luego la otra mano.',
    'landmine push up reach'),
  // staples
  ex('Half-kneeling Landmine Press', 'Press landmine con una rodilla en el suelo', reps(10, { kg: 10, ...side }), ['shoulders', 'chest', 'core'],
    'One knee on the floor, end of the bar in the hand of that same side at the shoulder; press up and forward without leaning back, lower slowly.',
    'Una rodilla en el suelo, el extremo de la barra en la mano de ese mismo lado, junto al hombro; empuja arriba y al frente sin echarte atrás y baja despacio.'),
  ex('Landmine Thruster', 'Thruster con landmine', reps(10, { kg: 15 }), ['quads', 'glutes', 'shoulders'],
    'Squat with the end of the bar at the chest and, coming up fast, press it up and forward with both hands in one movement.',
    'Sentadilla con el extremo de la barra al pecho y, al subir rápido, empújalo arriba y al frente con las dos manos en un solo movimiento.'),
  ex('Landmine Deadlift', 'Peso muerto con landmine', reps(10, { kg: 30 }), ['glutes', 'hamstrings', 'back'],
    'Facing the anchor, end of the bar on the floor between the feet; grab it with both hands, flat back, push the floor away and stand tall.',
    'De cara al anclaje, el extremo de la barra en el suelo entre los pies; agárralo con las dos manos, espalda recta, empuja el suelo y ponte erguido.'),
  'Landmine Row', 'Coil Landmine Press',
]

/* ---------- curate-8: the user's phone ---------- */

/**
 * One hand-typed exercise takes the name of `to`. `es` replaces an empty Spanish name or exactly
 * `wasEs`; `cue` goes above the user's own note; link and muscles only where there are none.
 */
const named = (id, from, to, { wasEs, muscles } = {}) => ({
  id, from, es: to.names.es, wasEs, cue: to.desc, gaps: { link: to.link, muscles: to.muscles },
  set: { name: to.name, ...(muscles ? { muscles: to.muscles } : {}) },
})
const REVERSE_CURL = FOREARMS_MINE.find(e => e.name === 'Reverse Curl')
const WRIST_CURL = FOREARMS_MINE.find(e => e.name === 'Seated Barbell Wrist Curl')
const PULL_UPS = ex('Pull ups', 'Dominadas', {}, ['back', 'biceps'],
  'Palms away, pull the chest towards the bar, full hang at the bottom.',
  'Palmas hacia fuera, lleva el pecho hacia la barra, cuelga del todo abajo.')
const DIPS = ex('Dips', 'Fondos', {}, ['triceps', 'chest'],
  'Upright torso for triceps, lower to about 90° at the elbow, press up.',
  'Torso erguido para tríceps, baja hasta unos 90° de codo y empuja hacia arriba.')
const T_BAR = ex('T-bar Row', 'Remo en barra T', {}, ['back', 'biceps'],
  'Chest up, flat back, pull the handle to the chest, squeeze the shoulder blades, lower slowly.',
  'Pecho alto, espalda recta, lleva el agarre al pecho, junta las escápulas y baja despacio.')
const SEATED_CALF = ex('Seated Calf Raise', 'Elevación de gemelos sentado', {}, ['calves'],
  'Seated, pad on the knees, full stretch at the bottom, rise and pause at the top.',
  'Sentado, almohadilla sobre las rodillas, estira del todo abajo, sube y haz una pausa arriba.')

/** The same exercise twice: the never-used one folds into the other, whichever way round that is. */
const same = (a, aName, b, bName) => [
  { from: a, fromName: aName, into: b, intoName: bName },
  { from: b, fromName: bName, into: a, intoName: aName },
]

export const CURATE_8 = {
  id: 'curate-8', kind: 'curate',
  exercises: [
    named('vertical-chest-press', 'Vertical Chest Press', NEW.verticalPress, { wasEs: 'Press Vertical' }),
    named('inclined-bench-press', 'Inclined Bench press', NEW.inclineBar),
    named('inclined-bench-press-2', 'Inclined Bench Press', NEW.inclineDumbbell, { wasEs: 'Press de Banca Inclinado' }),
    named('combined-curl-arnold-press', 'Combined Curl & Arnold Press', NEW.curlArnold),
    named('seated-curl', 'Seated Curl', NEW.seatedCurl),
    named('super-concentrado', 'Súper concentrado', NEW.superCurl),
    named('bar-down', 'Bar down', NEW.barDown, { muscles: true }), // was forearms, biceps, back: it is an elbow extension
    named('bar-rise', 'Bar rise', NEW.chinPress),
    named('landmine-shoulder-press-single-arm', 'Landmine shoulder press single arm', NEW.landminePress),
    { id: 'landmine-shoulder-press-single-arm', from: 'Landmine shoulder press single arm', set: { reps: 10 } }, // the user: 10 per arm
    named('seated-lateral-rise', 'Seated Lateral rise', NEW.lateralMachine),
    named('polley-bar-upwards-pull', 'Polley Bar Upwards Pull', NEW.cableUpright),
    named('upwards-polley', 'Upwards polley', NEW.cableFront),
    named('adductor', 'Adductor', NEW.adductor, { wasEs: 'Adductor' }),
    named('perfect-squat', 'Perfect Squat', NEW.perfectSquat),
    named('gemelo-en-prensa', 'Gemelo en Prensa', NEW.pressCalf),
    named('seated-calf', 'Seated Calf', SEATED_CALF, { wasEs: 'Gemelo sentado' }),
    named('remo-en-barra-t', 'Remo en Barra T', T_BAR),
    named('remo-en-punta', 'Remo en Punta', NEW.landmineRow),
    named('high-row', 'High Row', NEW.highRow),
    named('lumbered-en-banco', 'Lumbares en banco', NEW.weightedExtension),
    named('pulley-extension-palm-down', 'Pulley extension palm down', NEW.pushdownOver, { muscles: true }),
    named('pulley-extension-palm-up', 'Pulley extension palm up', NEW.pushdownUnder, { muscles: true }),
    named('coil-landmine-press', 'Coil landmine press', NEW.coilPress),
    named('commando-pull-ups', 'Commando Pull ups', NEW.commando, { muscles: true }),
    // the user: the same as Reverse Curl / Seated Barbell Wrist Curl
    named('prone-curl', 'Prone Curl', REVERSE_CURL),
    named('giro-de-munecas-con-barra-sentado', 'Giro de muñecas con barra sentado', WRIST_CURL),
    named('pull-ups', 'Pull ups', PULL_UPS),
    named('dips-2', 'Dips', DIPS), // only shows if it was the used one
    // names only
    { id: 'seated-row', from: 'Seated row', es: 'Remo sentado', set: { name: 'Seated Row' } },
    { id: 'diverging-seated-row', from: 'Diverging seated row', es: 'Remo sentado divergente', set: { name: 'Diverging Seated Row' } },
    { id: 'remo-sentado-divergente', from: 'Iso-lateral Seated Row', es: 'Remo sentado isolateral', wasEs: 'Remo sentado divergente', set: {} },
    { id: 'curl-with-wrist-twist', from: 'Curl with wrist twist', set: { name: 'Curl with Wrist Twist' } },
    // two exercises read "Press militar" in Spanish
    { id: 'overhead-press', from: 'Overhead Press', es: 'Press de hombros con barra', wasEs: 'Press militar', set: {} },
  ],
  merges: [
    ...same('incline-bench-press', 'Incline Bench Press', 'inclined-bench-press', 'Inclined Bench press'),
    ...same('incline-dumbbell-press', 'Incline Dumbbell Press', 'inclined-bench-press-2', 'Inclined Bench Press'),
    ...same('t-bar-row', 'T-bar Row', 'remo-en-barra-t', 'Remo en Barra T'),
    ...same('seated-calf-raise', 'Seated Calf Raise', 'seated-calf', 'Seated Calf'),
    ...same('pull-ups', 'Pull ups', 'dominadas', 'Pull ups'),
    ...same('dips-2', 'Dips', 'dips', 'Dips'),
    ...same('prone-curl', 'Prone Curl', 'curl-prone-grip', 'Reverse Curl'),
    ...same('giro-de-munecas-con-barra-sentado', 'Giro de muñecas con barra sentado', 'curl-muneca-sentado', 'Seated Barbell Wrist Curl'),
  ],
}

/* ---------- the packs: `onlyNew` appends just what the phone does not have ---------- */

const append = (key, appendTo, name, exercises) =>
  ({ id: `gym-${key}-1`, label: 'classic', appendTo, appendOnly: true, onlyNew: true, groups: [{ name, exercises }] })
const newGroup = (key, appendTo, name, es, exercises) =>
  ({ id: `gym-${key}-1`, label: 'classic', appendTo, onlyNew: true, before: ['kegels-men', 'kegels-women'], groups: [{ name, names: { es }, exercises }] })

export const GYM_PACKS = [
  append('chest', ['nuevo-grupo-4', 'chest'], 'Chest', [...CHEST_MINE, NEW.verticalPress, INCLINE_MACHINE, WEIGHTED_PUSH_UPS, ...MORE.chest]),
  append('biceps', 'biceps', 'Biceps', [...BICEPS_MINE, NEW.seatedCurl, NEW.curlArnold, NEW.superCurl, ...ARM_CURLS, ...MORE.biceps]),
  append('triceps', 'triceps', 'Triceps', [...TRICEPS_MINE, NEW.barDown, ...MORE.triceps]),
  append('shoulders', 'shoulders', 'Shoulders', [...SHOULDERS_MINE, NEW.chinPress, NEW.landminePress, NEW.lateralMachine, NEW.cableUpright, NEW.cableFront, ...MORE.shoulders]),
  append('legs', 'leg-day', 'Leg Day', [...LEGS_MINE, NEW.adductor, NEW.perfectSquat, NEW.pressCalf, SUMO_DEADLIFT, ...MORE.legs]),
  append('back', ['nuevo-grupo', 'back'], 'Back', [...BACK_MINE, NEW.highRow, NEW.landmineRow, NEW.weightedExtension, ...MORE.back]),
  append('core', 'core', 'Core', MORE.core),
  append('kettlebell', 'kettlebell-supergroup', 'Kettlebell Supergroup', KETTLEBELL_MINE),
  newGroup('forearms', ['nuevo-grupo-3', 'forearms'], 'Forearms', 'Antebrazos', [...FOREARMS_MINE, ...REVERSE_CURLS, NEW.pushdownOver, NEW.pushdownUnder, ...MORE.forearms]),
  newGroup('functional', ['nuevo-grupo-2', 'functional'], 'Functional', 'Funcional', [...FUNCTIONAL_MINE, NEW.commando, NEW.coilPress]),
  newGroup('landmine', 'landmine', 'Landmine', 'Landmine', LANDMINE), // after the packs its named entries come from
]
