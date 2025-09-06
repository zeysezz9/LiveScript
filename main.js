const Lexer = require('./lexer');
const Parser = require('./parser');
const Interpreter = require('./interpreter');
const fs = require('fs');
const path = require('path');

class EasyScript {
    constructor() {
        this.lexer = new Lexer();
        this.parser = new Parser();
        this.interpreter = new Interpreter();
        this.loadedModules = new Map(); // Кэш загруженных модулей
    }

    // Выполнение кода из строки
    run(code, filePath = null) {
        try {
            const tokens = this.lexer.tokenize(code);
            const ast = this.parser.parse(tokens);
            return this.interpreter.execute(ast, filePath);
        } catch (error) {
            return `Error: ${error.message}`;
        }
    }

    // Выполнение .ls файла
    runFile(filename) {
        try {
            // Добавляем расширение .ls если его нет
            if (!filename.endsWith('.ls')) {
                filename += '.ls';
            }

            const fullPath = path.resolve(filename);
            const code = fs.readFileSync(fullPath, 'utf8');
            return this.run(code, fullPath);
        } catch (error) {
            return `File Error: ${error.message}`;
        }
    }

    // Загрузка модуля (для импортов)
    loadModule(modulePath, currentFilePath) {
        try {
            // Определяем полный путь к модулю
            let fullPath;
            
            if (modulePath.startsWith('./') || modulePath.startsWith('../')) {
                // Относительный путь
                const currentDir = currentFilePath ? path.dirname(currentFilePath) : process.cwd();
                fullPath = path.resolve(currentDir, modulePath);
            } else {
                // Абсолютный путь или путь от корня проекта
                fullPath = path.resolve(modulePath);
            }

            // Добавляем расширение .ls если его нет
            if (!fullPath.endsWith('.ls')) {
                if (fs.existsSync(fullPath + '.ls')) {
                    fullPath += '.ls';
                } else if (fs.existsSync(path.join(fullPath, 'index.ls'))) {
                    fullPath = path.join(fullPath, 'index.ls');
                } else {
                    throw new Error(`Module not found: ${modulePath}`);
                }
            }

            // Проверяем кэш
            if (this.loadedModules.has(fullPath)) {
                return this.loadedModules.get(fullPath);
            }

            // Читаем и выполняем модуль
            const code = fs.readFileSync(fullPath, 'utf8');
            const tokens = this.lexer.tokenize(code);
            const ast = this.parser.parse(tokens);
            
            // Создаем изолированную среду для модуля
            const moduleInterpreter = new Interpreter();
            const moduleExports = {};
            
            // Добавляем переменную exports в среду модуля
            moduleInterpreter.globals.define('exports', moduleExports);
            
            // Выполняем модуль
            moduleInterpreter.execute(ast, fullPath);
            
            // Сохраняем в кэш
            this.loadedModules.set(fullPath, moduleExports);
            
            return moduleExports;
        } catch (error) {
            throw new Error(`Import error: ${error.message}`);
        }
    }

    // REPL режим
    startREPL() {
        const readline = require('readline');
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout,
            prompt: 'EasyScript (.ls)> '
        });

        console.log('EasyScript REPL v1.0 (.ls files supported)');
        console.log('Type "exit" to quit, "help" for commands\n');
        
        rl.prompt();

        rl.on('line', (line) => {
            line = line.trim();
            if (line === 'exit') {
                rl.close();
                return;
            }
            
            if (line === 'help') {
                console.log('Commands:');
                console.log('  exit - quit REPL');
                console.log('  help - show this help');
                console.log('  load <file.ls> - load and execute .ls file');
                console.log('Example: load examples/math.ls');
                rl.prompt();
                return;
            }

            if (line.startsWith('load ')) {
                const filename = line.substring(5).trim();
                const result = this.runFile(filename);
                console.log(result);
                rl.prompt();
                return;
            }
            
            if (line) {
                const result = this.run(line);
                console.log(result);
            }
            rl.prompt();
        });

        rl.on('close', () => {
            console.log('Goodbye!');
            process.exit(0);
        });
    }
}

// Использование
if (require.main === module) {
    const easyscript = new EasyScript();
    
    // Пример использования
    const exampleCode = `
        // Пример основного файла
        import "./math" as math;
        import "./utils/string" as str;
        
        var result = math.add(5, 3);
        print("5 + 3 = " + result);
        
        var greeting = str.capitalize("hello world");
        print(greeting);
        
        // Экспорт для других модулей
        func main() {
            print("Main function executed");
        }
        
        exports.main = main;
    `;
    
    console.log("=== EasyScript (.ls) Example ===");
    
    // Запуск REPL если нет аргументов
    if (process.argv.length === 2) {
        easyscript.startREPL();
    } else {
        // Выполнение файла
        const filename = process.argv[2];
        console.log(easyscript.runFile(filename));
    }
}

module.exports = EasyScript;