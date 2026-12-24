// Revisión aprobada el 20-11-2026. Se instala como nuevas revisiones de Biblioteca.
// No muta catálogos originales ni instantáneas de eventos ya creados.
export function applyGloveTurns(g){
 if(g.id!=='manos-mantequilla'||g.executionVersion!==1||g.executionMode!=='simultaneous')return;
 g.executionMode='turns';
 g.mode='Un equipo por turno';
 g.manualRevision=1;
 g.approvedCatalogRevision+=':guantes';
 g.seconds=120;
 g.unlimited=false;
 g.publicRules='Cada equipo tiene 120 segundos para envolver correctamente una caja con el mismo par de guantes. Gana el menor tiempo válido.';
 g.steps=['Ponte los guantes cuando llegue tu turno.','El conductor inicia el reloj y valida la caja envuelta.','Si no terminas, recibes cero puntos. Pasa los guantes al siguiente equipo.'];
 g.privateInstructions='Registra la finalización solo si la caja está bien envuelta. En otro caso, finaliza el turno sin completar.';
 for(const m of g.materials)if(m.name==='Guantes de cocina')m.unit='par compartido';
}
export function applyTowerRules(g){
 if(g.id!=='torre-traicionera'||g.executionVersion!==1||String(g.approvedCatalogRevision).endsWith(':codos'))return;
 g.approvedCatalogRevision+=':codos';
 g.description='Construye una pirámide de seis vasos usando solo los codos.';
 g.publicRules='Usa solo los codos para formar una pirámide estable de seis vasos (3, 2 y 1). No uses manos ni dedos para sujetar, empujar o acomodar los vasos.';
 g.steps=['Coloca tres vasos en la base, dos encima y uno arriba.',
  'Todos empiezan a la vez. El conductor valida cada torre en pie en un máximo de 90 segundos.',
  'Gana el menor tiempo. Se reparten 100, 75, 50 y 25 puntos. Los empates comparten puesto. Sin completar, 0 puntos.'];
 g.preparation='Prepara seis vasos por equipo sobre una mesa estable.';
 g.privateInstructions='Registra la finalización solo si la pirámide queda en pie y se ha construido exclusivamente con los codos.';
}
export function applyRewardRules(g){
 if(g.id!=='roba-y-gana'||g.manualRevision!==1||g.rewardBalance===2)return;
 g.rewardBalance=2;
 g.approvedCatalogRevision+=':remontada';
 g.mode='Elecciones por clasificación y revelación simultánea';
 g.publicRules='Elijan por clasificación, del primero al último. Las seis tarjetas se revelan juntas. Solo los equipos rezagados pueden recibir transferencias de quienes lideran.';
 g.steps=['Cada equipo elige una tarjeta libre. En empate se sigue el orden de equipos.',
  'El conductor valida los retos. Si fallas, no ganas puntos ni recibes una transferencia.',
  'Puedes recuperar hasta la mitad de tu distancia al líder. Se transfieren hasta 150 puntos en total, sin saldos negativos.'];
 g.victory='El líder conserva sus premios de regalo o reto, pero no puede robar. Si hay varias solicitudes, el límite se reparte proporcionalmente.';
 g.tie='Los colíderes comparten el débito. Con empate general no hay transferencias.';
 g.noFinish='Los retos fallados no puntúan.';
}
export function manualCatalog(catalog){
 const c=JSON.parse(JSON.stringify(catalog));
 for(const g of c.games){
  applyGloveTurns(g);
  applyTowerRules(g);
  if(!['actor','tararea','roba-y-gana','hazme-sonido','palabras-prohibidas'].includes(g.id))continue;
  g.approvedCatalogRevision=String(g.approvedCatalogRevision)+':manual-20261120';g.manualRevision=1;
  if(['actor','tararea'].includes(g.id)){
   g.executionMode='turns';g.mode='Un equipo por turno; gana el menor tiempo válido';
   g.publicRules=g.id==='actor'?'Un representante recibe personaje, acción y lugar en privado. Sin hablar, representa los tres elementos para su equipo. Hasta 90 segundos por turno; gana el menor tiempo.':'Un representante recibe una canción privada y puede cambiarla antes de iniciar. Tararea sin palabras para su equipo. Hasta 60 segundos por turno; gana el menor tiempo.';
   g.steps=g.id==='actor'?['Un equipo por turno; tarjeta privada para su representante.','Representa personaje, acción y lugar sin hablar.','El conductor registra el tiempo al adivinar los tres elementos.']:['Un equipo por turno; canción privada para su representante.','Puede cambiar una canción desconocida antes de iniciar.','Tararea sin palabras; el conductor registra acierto y tiempo.'];
   g.privateInstructions='Mostrar solo al representante del equipo en turno. Nunca proyectar la tarjeta en TV.';
  }
  if(g.id==='hazme-sonido'||g.id==='palabras-prohibidas'){
   g.executionMode='turns';g.mode='Representante de espaldas a la TV; sus compañeros dan pistas';
   g.publicRules=g.id==='hazme-sonido'?'El representante está de espaldas a la TV y adivina. Sus compañeros hacen sonidos, sin palabras ni gestos. 60 segundos por equipo; gana el mayor número de aciertos.':'El representante está de espaldas a la TV y adivina. Sus compañeros dan pistas sin decir el objetivo, las tres prohibidas ni derivados evidentes. 60 segundos por equipo; gana el mayor número de aciertos.';
   g.steps=['Representante de espaldas a la TV; sus compañeros ven la tarjeta.',g.id==='hazme-sonido'?'Solo sonidos: sin palabras ni gestos.':'Sin objetivo, prohibidas ni derivados evidentes.',g.id==='hazme-sonido'?'Correcto o Pasar avanzan de tarjeta; no se repiten.':'Correcto, Pasar o infracción confirmada avanzan de tarjeta; no se repiten.'];
   g.privateInstructions='La tarjeta es pública para el equipo en TV, oculta al representante de espaldas.';
  }
  applyRewardRules(g);
 }
 return c;
}
