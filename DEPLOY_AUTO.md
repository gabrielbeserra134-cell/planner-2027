# Deploy Automático — Planner 2027

Sempre que o usuário pedir para **"publicar"** ou **"atualizar o app"** (ou **"subir atualização"**), siga automaticamente este fluxo na raiz do repositório (`c:\Users\Gabriel\Documents\PESSOAL\pplanner27`):

## Checklist Obrigatório

1. **Testes unitários:**
   ```powershell
   npm test
   ```
   Só prossiga se **100% dos testes** passarem.

2. **Build de produção & verificação TypeScript:**
   ```powershell
   npm run build
   ```
   Confirme **0 erros** de TypeScript (`tsc -b`) e geração limpa do PWA em `dist/` (`manifest.webmanifest` e `sw.js`).

3. **Revisão & Commit:**
   - Verifique `git status` para garantir que nenhum arquivo sensível (`.env*`, chaves de API `geminiApiKey` ou credenciais locais) esteja incluído.
   - Adicione as alterações e crie o commit com mensagem clara em português descrevendo o que mudou:
   ```powershell
   git add -A
   git commit -m "feat: <resumo claro das alterações>"
   ```

4. **Push para o GitHub Pages:**
   ```powershell
   git push origin main
   ```
   O workflow [deploy-pages.yml](.github/workflows/deploy-pages.yml) fará o build e publicará automaticamente em:
   `https://gabrielbeserra134-cell.github.io/planner-2027/`

---

## Regras Rápidas
- Nunca commitar `.env`, chaves do Gemini ou URLs/credenciais privadas.
- Nunca usar `git push --force` na branch `main`.
- Repositório remoto: `https://github.com/gabrielbeserra134-cell/planner-2027.git`
