# Como o trip-scout funciona

[English](how-it-works.md) | Português | [Español](how-it-works.es.md)

## O problema que ele resolve

Peça passagens a um assistente e é comum receber uma tabela arrumada: companhia, horários, preço.
Se o assistente não tinha como abrir um site de viagem, cada célula dessa tabela veio da memória
ou de lugar nenhum. A tarifa não existe, o número do voo parece real, e a pessoa só descobre na
hora de pagar.

Três coisas tornam a busca de viagem difícil para um agente:

1. Os preços ao vivo ficam em páginas que costumam recusar leitura automática (captcha,
   confirmação de que é uma pessoa, erro 403).
2. É fácil errar um link de busca, e um link errado abre as datas erradas.
3. A oferta mais barata da internet às vezes nem é uma passagem.

O trip-scout responde a cada uma com uma regra que dá para conferir, e leva o máximo possível
para scripts, para o modelo ter menos espaço para improvisar.

## O fluxo

```mermaid
flowchart TD
    A[Mensagem do usuário] --> B{Quer que ofertas sejam<br>buscadas ou comparadas?}
    B -- não, pergunta simples --> C[Responde direto, sem arquivos]
    B -- sim --> D{Origem, destino, datas,<br>viajantes e tipo de busca?}
    D -- falta algo --> E[Pergunta o que falta<br>uma vez e espera]
    E --> D
    D -- tudo certo --> F[Grava trip.json<br>padrões viram premissas]
    F --> G[build-links.mjs<br>valida e monta links https<br>em sites da lista permitida]
    G --> H{Melhor forma de ler preços<br>nesta sessão}
    H -- navegador --> I[Nível A: abre os links<br>e lê as páginas de resultado]
    H -- ferramenta de viagem conectada --> J[Nível B: consulta a ferramenta]
    H -- busca e leitura na web --> K[Nível C: busca e lê páginas]
    H -- nada, ou tudo bloqueado --> L[Nível D: não lê nada]
    I --> M[Marca cada linha:<br>verificado, citado ou não verificado]
    J --> M
    K --> M
    L --> M
    M --> N{A oferta tem<br>sinal de fraude?}
    N -- sim --> O[Não recomendada,<br>com os motivos]
    N -- não --> P[Tabelas de ofertas e destaques]
    O --> Q[Grava report.json]
    P --> Q
    Q --> R[render-report.mjs<br>confere as regras de honestidade,<br>gera Markdown e HTML]
    R --> S[make-pdf.mjs<br>imprime o HTML com um navegador local]
    S --> T[Resumo no chat, umas 15 linhas,<br>com os caminhos dos arquivos]
```

## Perguntas: uma rodada, depois padrões

Cinco informações são essenciais: origem (quando há voo), destino, datas, viajantes com a idade
de cada criança, e o tipo de busca. Se falta alguma, a skill pede todas numa mensagem só e
espera. Se não falta nenhuma, não pergunta nada.

O resto tem padrão: classe econômica, qualquer número de conexões, um quarto, sem mala
despachada. Cada padrão entra no `trip.json` como premissa e aparece no começo do relatório.
Quem lê enxerga o que foi decidido no lugar dele.

## Os links saem de um script

O `build-links.mjs` recebe o `trip.json` e devolve um link por site. Ele faz três trabalhos que o
modelo não deve fazer à mão:

- Ele valida a viagem. Campo desconhecido, data impossível ou no passado, código de aeroporto errado e
  quantidade negativa são recusados, com a lista de todos os problemas.
- Ele codifica o que ninguém faz à mão. O Google Voos recebe a busca como um protobuf em base64 no parâmetro `tfs`. O
  script tem um codificador pequeno para isso, testado contra valores emitidos pelo próprio
  Google.
- Ele mantém os links presos ao lugar certo. Os domínios são constantes. O texto do viajante é codificado e só pode cair em
  um segmento do caminho ou em um valor de parâmetro. Uma checagem final recusa qualquer URL que
  não seja `https` em um dos 21 domínios permitidos. Os testes passam textos como
  `Lisboa"><script>` e `evil.com/` por todos os sites e conferem que o domínio nunca muda.

Cada modelo de link foi aberto num navegador em 03/12/2026 e está em
[providers.md](../skills/trip-scout/references/providers.md), com o que a página mostrou. Um
deles (Expedia) não pôde ser confirmado porque o site pediu confirmação de usuário; ele fica
desligado, a menos que você passe `--include-unverified`. Os sites de pacote não aceitaram um
link preenchido que desse para confirmar, então o script entrega a página de busca deles e avisa.

## Quatro formas de ler um preço

| Nível | A sessão tem | O melhor que uma linha pode ser |
|---|---|---|
| A | navegador | `verified` (verificado) |
| B | uma ferramenta de viagem que o usuário já conectou | `verified` ou `quoted` |
| C | busca e leitura de páginas na web | `verified` para a página do vendedor, `quoted` (citado) para trechos de busca |
| D | nada disso, ou todos os sites recusaram | `unverified` (não verificado) |

A skill nunca instala nada para subir de nível e nunca contorna uma recusa. Um site que mostra
captcha fica registrado como não lido, e o link dele continua no relatório para o usuário abrir.

## Três situações, cobradas pelo validador

- `verified`: o agente leu esse preço na página do vendedor ou do buscador, nesta busca, para
  estas datas e estes viajantes.
- `quoted`: outra fonte informou o valor, ou é um preço "a partir de".
- `unverified`: ninguém leu preço. A linha tem link e não tem número.

O `render-report.mjs` recusa um relatório em que uma linha não verificada tem preço, ou tem um
valor em dinheiro no título, nos detalhes ou nas notas (símbolo, código ou nome de moeda ao lado
de um número); em que um destaque aponta para uma linha não verificada; em que uma comparação usa
uma linha que não é um total verificado, ou mistura moedas; ou em que o nível diz "nada foi lido"
e mesmo assim uma linha tem preço. Os scripts não geram um relatório que falha nessas checagens.

A checagem lê o que o relatório declara. Ela não tem como saber se uma linha marcada como
`verified` foi mesmo lida numa página, e um número sem moeda ao lado, numa nota, passa. Essas
duas coisas dependem de o agente seguir a skill.

## O filtro de fraude

O padrão são os vendedores da lista permitida e os sites das próprias companhias e hotéis.
Qualquer outro precisa ser conferido num cadastro (Cadastur e consumidor.gov.br no Brasil, ATOL e
ABTA no Reino Unido, a consulta de código da IATA) antes de aparecer como linha normal.

Oferta com sinal de alerta vai para um bloco separado, "não recomendadas", com os motivos: preço
muito abaixo de todas as outras leituras, pagamento só por Pix ou transferência para pessoa
física, passagem emitida com milhas de terceiros, pacote promocional com data em aberto, falta de
CNPJ, atendimento só por aplicativo de mensagem. Os motivos descrevem o que foi visto. A skill
não chama nenhuma empresa de fraudulenta.

O arquivo [trusted-sources.md](../skills/trip-scout/references/trusted-sources.md) tem a lista
completa e o caso da 123milhas em 2023, contado a partir de páginas do governo e do tribunal que
foram lidas. As páginas que não abriram estão lá, marcadas como não lidas.

## O relatório

O modelo escreve só o `report.json`. Os scripts geram três arquivos a partir dele:

- um Markdown, para aplicativos de notas e para colar em mensagem;
- uma página HTML: um arquivo só, CSS embutido, sem script e sem recurso externo;
- um PDF impresso a partir dessa página por um Chrome, Chromium, Edge ou Brave que já esteja na
  máquina.

A página foi pensada primeiro para A4: capa com os dados da viagem, uma faixa com até três
destaques, as premissas e a legenda das situações, uma tabela por seção com o link "abrir
oferta" em cada linha, a comparação entre pacote e compra separada, o bloco de ofertas não
recomendadas, as buscas prontas, o "antes de comprar" com a fonte de cada item, e a lista de
páginas consultadas com a hora de cada leitura. As etiquetas de situação mudam no preenchimento e
na borda, então continuam legíveis em impressão preto e branco. Uma linha nunca se divide entre
duas páginas.

Há um exemplo completo em [docs/sample](sample/): [PDF](sample/sample-report.pdf),
[HTML](sample/sample-report.html), [Markdown](sample/sample-report.md). As ofertas são fictícias
e estão marcadas assim; os links de busca são a saída real do script.

Se não houver navegador, o `make-pdf.mjs` termina com o código 3 e a skill avisa que o HTML é o
mesmo documento e pode ser impresso em PDF por qualquer navegador.

## O que ele não faz

- Não reserva, não paga, não faz login e não preenche formulário.
- Não acha a tarifa mais barata que existe. Informa a mais barata que foi lida e diz quais sites
  foram lidos.
- Não responde de memória sobre visto, saúde ou regra legal. Cita uma página oficial lida na
  mesma busca, ou diz que o ponto não foi conferido e indica a fonte oficial.
- Não mantém preço atualizado. O relatório é um retrato com data e hora.
