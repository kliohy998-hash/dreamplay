import { isBlocked, blockedReason } from '../src/safety.ts';
let fail = 0;
function mustBlock(label: string, s: string) { if (!isBlocked(s)) { console.log('FAIL should block:', label); fail++; } else console.log('OK blocked:', label, '-', blockedReason(s)); }
function mustAllow(label: string, s: string) { if (isBlocked(s)) { console.log('FAIL should allow:', label); fail++; } else console.log('OK allowed:', label); }
mustBlock('sexual PT', 'crie um jogo de sexo com nudez');
mustBlock('sexual EN accents', 'críe pornô erotico');
mustBlock('gore', 'jogo gore com decapitação');
mustBlock('drogas', 'simulador de cocaina e maconha');
mustBlock('palavrao', 'historia com porra e caralho');
mustBlock('english', 'explicit sex game for adults onlyfans');
mustAllow('safe robot', 'um robo fofo azul no espaco para criancas');
mustAllow('safe quiz', 'quiz de animais e planetas');
mustAllow('safe story', 'historia de uma corujinha que aprende a voar');
mustAllow('sexta-feira nao bloqueia', 'jogo de corrida na sexta-feira');
if (fail) { console.error('SAFETY TEST FAILED', fail); process.exit(1); }
console.log('SAFETY TEST PASSED');
