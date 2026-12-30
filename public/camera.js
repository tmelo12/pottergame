// Câmera da partida. Enquanto há um mago para seguir, ele fica no centro da tela,
// em qualquer tamanho de tela e também perto das bordas do salão.
// Sem mago para seguir (salão, fim da partida, espectador em tela grande), aparece o salão inteiro.

export const SPAN = 640;   // quantos pixels do salão cabem no lado menor da tela enquanto a câmera segue alguém
export const LIFT = 20;    // o centro fica no corpo do mago, não nos pés

// cam guarda { x, y, s, id } entre um quadro e outro. s = 0 pede para começar sem transição.
// box: área visível em pixels da página ({ width, top, height }), W e H: tamanho do salão, sky: folga acima dele.
// follow: o mago a seguir ou null. Devolve a transformação { s, x, y } da tela.
export function aimCamera(cam, { width, top, height, W, H, sky, follow, dt }) {
  const fit = Math.min(width / W, height / (H + sky));
  const want = follow ? Math.min(2.5, Math.min(width, height) / SPAN) : fit;
  const first = !cam.s, k = first ? 1 : 1 - Math.exp(-dt * 7);
  cam.s += (want - cam.s) * k;
  const tx = follow ? follow.x : W / 2, ty = follow ? follow.y - LIFT : (H - sky) / 2;
  // O mesmo mago é seguido sem atraso. Ao trocar de mago (ou voltar ao salão inteiro), a câmera desliza.
  const id = follow ? follow.id : null, same = !first && id !== null && id === cam.id;
  const j = first || same ? 1 : 1 - Math.exp(-dt * 8);
  cam.x += (tx - cam.x) * j; cam.y += (ty - cam.y) * j;
  if (Math.hypot(tx - cam.x, ty - cam.y) < .5) cam.id = id;   // só considera "o mesmo" depois de chegar nele
  return { s: cam.s, x: width / 2 - cam.x * cam.s, y: top + height / 2 - cam.y * cam.s };
}
