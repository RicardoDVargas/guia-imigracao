# Guia de Imigração

Guia aberto para brasileiros que querem morar fora legalmente e, um dia, ter a cidadania. Compara 8 países (Portugal, Espanha, Irlanda, Holanda, Alemanha, Canadá, EUA e Nova Zelândia), além das rotas de cidadania espanhola por avós e italiana por descendência.

**Site:** https://ricardodvargas.github.io/guia-imigracao/

## O que tem

- **Partidas**: painel com os países em ordem de encaixe, a rota mais indicada, o custo da mudança e os anos até a cidadania.
- **Custo da mudança (simulador)**: diga quem vai (sozinho, casal, família ou mais pessoas), a renda de cada um, gastos, dívidas e gatos. O simulador soma vistos, documentos, passagens, animais, reserva e comprovação financeira e mostra o mês em que a poupança chega lá.
- **Poder de compra**: escolha o trabalho de cada pessoa lá fora e compare a sobra do mês, carro, casa e viagens com o Brasil.
- **Ranking**: mude os pesos (segurança, salário, facilidade do visto…) e veja a ordem mudar.
- **Meu plano**: fases de hoje até a cidadania, com etapas para marcar e anotações.
- **Páginas de país**: vistos, custos item a item, cidades, emprego, segurança, cultura, leis, saúde e família, gatos e cidadania.
- **Fontes**: cada número tem link, data de checagem e resultado da revalidação (verificado, corrigido ou não confirmado).

Os valores foram pesquisados e revalidados em dezembro de 2026. Leis de imigração mudam com frequência: confira sempre na fonte oficial antes de decidir.

## Seus dados

Tudo o que você digita fica **só no seu navegador** (localStorage). Nada é enviado para servidor. Para levar para outro aparelho ou guardar uma cópia, use **Exportar** e **Importar** no rodapé.

## Para atualizar

O site é estático (HTML, CSS e JavaScript sem build). Os dados ficam em `data/`:

- `data/countries/<código>.json`: um arquivo por país (rotas de visto, custos, salários, cidades, fontes…).
- `data/special/`: Espanha por avós, Itália por descendência e a base de comparação do Brasil.
- `data/summary.json`: texto da página inicial.
- `data/plan-template.json`: fases e etapas do plano.
- `data/fx.json`: câmbio usado nas conversões.

Depois de editar:

```bash
node scripts/validate-data.mjs   # confere os dados (campos, fontes citadas, números)
node --test tests/*.test.mjs     # testes dos cálculos
bash scripts/build.sh            # monta dist/
npx serve dist                   # ou qualquer servidor estático, para ver localmente
```

Cada `push` na branch `main` roda essas checagens e publica o site no GitHub Pages (`.github/workflows/pages.yml`).

## Aviso

Este guia é informativo e não substitui orientação jurídica. Não indica consultorias: em cada país há uma explicação de quem pode legalmente dar assessoria de imigração e como conferir o registro.
