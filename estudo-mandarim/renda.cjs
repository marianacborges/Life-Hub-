// renda: meio motivo desenhado à mão e espelhado; repete a cada 200 unidades, com a borda reta em cima
const meio=`<g fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round">
<path stroke-width="10.5" d="M-1 47H9C19 47 22 31 32 31C38 31 40 35 46 34C48 22 52 18 60 18C66 18 68 22 74 21C82 14 88 6 101 6"/>
<path stroke-width="5" d="M31 36C31 47 38 52 43 48C46 45 44 40 40 41"/><path stroke-width="4.5" d="M71 24C74 34 70 40 64 37M52 27C51 36 55 42 59 47M83 15C80 21 84 26 88 23C90 21 89 18 87 18"/>
<path stroke-width="1.9" d="M59 47L63 59L73 43M88 23L100 24M100 23C91 35 91 46 100 60L81 84M89 46L100 60M73 43L84 45M75 53H84M63 60L56 51M47 60L36 50M47 61L31 81M49 61V85M63 61C66 72 64 79 62 86M65 62C70 71 77 78 84 85M74 47C75 62 79 74 82 84M84 48C88 62 93 74 97 85M4 51C9 64 12 78 12 91M11 51C12 66 16 78 23 86M28 42C25 58 26 74 29 85"/></g>
<path d="M75 44C80 38 88 38 94 44C88 51 80 50 75 44ZM47 60C52 56 59 56 63 60C58 64 52 64 47 60Z"/><circle cx="63.500" cy="60" r="4"/>
<path d="M-1 91Q7 91 13 86L17 82Q23 88 29 82L34 84Q39 92 46 84L50 82Q56 88 60 83Q67 93 75 84L80 82Q86 88 92 82L95 82Q97 87 101 87V98Q90 101 80 98Q65 101 50 97.500Q25 100-1 97.500Z"/>`;
module.exports='data:image/svg+xml;base64,'+Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><g transform="matrix(1 0 0-1 0 99.500)"><g id="m">${meio.replace(/\n/g,'')}</g><use href="#m" transform="matrix(-1 0 0 1 200 0)"/></g></svg>`).toString('base64');
