# TOPOX — versão leve para navegador/APK

Esta edição removeu o backend Node/Express e as integrações Firebase (Auth, Firestore e Firebase Admin), além dos arquivos de deploy do servidor. O projeto fica preparado para compilação como aplicação web estática no Free HTML to APK.

## Compilar
- Instale as dependências com `npm install`.
- Gere a versão web com `npm run build`.
- A pasta de saída é `dist/`.

## Observações
- Recursos locais do jogo, interface, controles, áudio, mapas e progresso armazenado no navegador foram mantidos.
- Login Google, painel administrativo, banimentos e dados sincronizados em tempo real pelo servidor/Firebase não funcionam nesta edição.
- Recursos que dependem de `/api` ou de servidor WebSocket precisam de backend compatível para funcionar online; esta edição é voltada à compilação web/APK.
