# Code from other people

`chrono.js` is [chrono-node](https://github.com/wanasit/chrono) 2.10.3 (MIT licence, Copyright (c) 2014 Wanasit Tanakitrungruang),
with only British English (`en.GB`) and Russian (`ru.casual`) in it. Don't edit it by hand. To make it again:

```
npm install --no-save chrono-node@2.10.3 esbuild
printf "import { GB } from 'chrono-node/en';\nimport { casual } from 'chrono-node/ru';\nexport const en = GB, ru = casual;\n" > chrono-entry.js
npx esbuild chrono-entry.js --bundle --minify --charset=utf8 --target=es2020 --format=iife --global-name=CHR --outfile=chrono.js
```

then put the two comment lines back at the top and the `if (typeof module ...` line back at the end.
