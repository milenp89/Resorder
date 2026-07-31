# POS/ПОС (Пазарувай от сърце)

## Development server

Run `ng serve` for a dev server. Navigate to `http://localhost:4200/`. The app will automatically reload if you change any of the source files.

## Code scaffolding

Run `ng generate component component-name` to generate a new component. You can also use `ng generate directive|pipe|service|class|guard|interface|enum|module`.

## Build

Run `ng build` to build the project. The build artifacts will be stored in the `dist/` directory.

## Running unit tests

Run `ng test` to execute the unit tests via [Karma](https://karma-runner.github.io).

## Running end-to-end tests

Run `ng e2e` to execute the end-to-end tests via a platform of your choice. To use this command, you need to first add a package that implements end-to-end testing capabilities.

## Further help

To get more help on the Angular CLI use `ng help` or go check out the [Angular CLI Overview and Command Reference](https://angular.io/cli) page.


## Steps to take:
I. Install Node LTS - https://nodejs.org/en/download/
    For Ubuntu:
        curl -fsSL https://deb.nodesource.com/setup_17.x | sudo -E bash -
        sudo apt-get install -y nodejs
II. Install Angular - https://angular.io/guide/setup-local
    npm install -g @angular/cli
III. Install typescript
    npm i -g typescript
    npm i -g ts-node
IV. Install VS Code and add extensions -https://code.visualstudio.com/Download:
    On Ubuntu:
        sudo snap install --classic code
        sudo apt update
        sudo apt install software-properties-common apt-transport-https wget
        wget -q https://packages.microsoft.com/keys/microsoft.asc -O- | sudo apt-key add -
        sudo add-apt-repository "deb [arch=amd64] https://packages.microsoft.com/repos/vscode stable main"
        sudo apt install code
        sudo apt update
        sudo apt upgrade
    - Live Server
    - Angular Snippets
    - Angular Language Service # https://medium.com/@stephen.jcombs/10-best-vscode-extensions-for-angular-dev-in-2021-bd3773b6f882
    - Debugger for Firefox
    - Microsoft Edge Tools for VS Code
    - EditorConfig for VS Code
    - npm
    - ESlint - and configure it
    - Prettier
        npm install --save-dev --save-exact prettier  # Run it for the project, to check the formatting.
    - Code Spell Checker
V. Install and initialize Firebase
    npm install firebase -g
    npm install firebase-tools -g
    firebase login

## Informational

Countries are taken from https://gist.github.com/Kras4ooo/36072ce88adfcaba3601
Places, Streets, Neighborhoods are taken from:
  https://github.com/Kostadin/Places-in-Bulgaria
  https://crc.bg/files/_bg/postCodes_all__4_-_2016full.pdf
  https://www.zamzar.com - Convert PDF to CSV - So So working fine from https://crc.bg/files/_bg/postCodes_all__4_-_2016full.pdf
  Generated from: additional-resources
