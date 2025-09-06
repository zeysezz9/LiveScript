const EasyScript = require('./main');
const fs = require('fs');
const path = require('path');

function createTestFiles() {
    // Создаем папки для тестов
    const dirs = ['test_examples', 'test_examples/utils'];
    dirs.forEach(dir => {
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    });

    // Создаем тестовые .ls файлы
    const mathFile = `
// Math utilities
func add(a, b) {
    return a + b;
}

func multiply(a, b) {
    return a * b;
}

exports.add = add;
exports.multiply = multiply;
exports.PI = 3.14159;
`;

    const stringFile = `
// String utilities  
func greet(name) {
    return "Hello " + name + "!";
}

exports.greet = greet;
`;

    const mainFile = `
import "./math" as math;
import "./utils/string" as str;

var result = math.add(5, 3);
print("5 + 3 = " + result);

var greeting = str.greet("World");
print(greeting);

print("PI value: " + math.PI);
`;

    fs.writeFileSync('test_examples/math.ls', mathFile);
    fs.writeFileSync('test_examples/utils/string.ls', stringFile);
    fs.writeFileSync('test_examples/main.ls', mainFile);
}

function cleanupTestFiles() {
    // Удаляем тестовые файлы
    const files = [
        'test_examples/math.ls',
        'test_examples/utils/string.ls', 
        'test_examples/main.ls'
    ];
    
    files.forEach(file => {
        if (fs.existsSync(file)) {
            fs.unlinkSync(file);
        }
    });
    
    // Удаляем папки
    if (fs.existsSync('test_examples/utils')) {
        fs.rmdirSync('test_examples/utils');
    }
    if (fs.existsSync('test_examples')) {
        fs.rmdirSync('test_examples');
    }
}

function runTests() {
    const easyscript = new EasyScript();
    
    // Связываем интерпретатор с главным классом для импортов
    easyscript.interpreter.setEasyScript(easyscript);
    
    const tests = [
        {
            name: "Basic arithmetic",
            code: `
                var a = 5;
                var b = 3;
                print(a + b);
                print(a * b);
            `,
            expected: "8\n15"
        },
        {
            name: "Function declaration and call",
            code: `
                func add(x, y) {
                    return x + y;
                }
                var result = add(10, 20);
                print(result);
            `,
            expected: "30"
        },
        {
            name: "Object member access",
            code: `
                var obj = {};
                obj.name = "Test";
                obj.value = 42;
                print(obj.name);
                print(obj.value);
            `,
            expected: "Test\n42"
        },
        {
            name: "Export functionality",
            code: `
                func testFunc() {
                    return "exported";
                }
                exports.test = testFunc;
                print(exports.test());
            `,
            expected: "exported"
        }
    ];

    console.log("Running EasyScript (.ls) Tests...\n");
    
    let passed = 0;
    let total = tests.length;
    
    tests.forEach((test, index) => {
        console.log(`Test ${index + 1}: ${test.name}`);
        const result = easyscript.run(test.code).trim();
        const expected = test.expected.trim();
        
        if (result === expected) {
            console.log("✓ PASSED\n");
            passed++;
        } else {
            console.log("✗ FAILED");
            console.log(`Expected: ${expected}`);
            console.log(`Got: ${result}\n`);
        }
    });
    
    // Тестируем импорты
    console.log("Testing imports with .ls files...");
    
    try {
        createTestFiles();
        
        const result = easyscript.runFile('test_examples/main.ls');
        const expectedImport = "5 + 3 = 8\nHello World!\nPI value: 3.14159";
        
        if (result.trim() === expectedImport.trim()) {
            console.log("✓ Import test PASSED\n");
            passed++;
            total++;
        } else {
            console.log("✗ Import test FAILED");
            console.log(`Expected: ${expectedImport}`);
            console.log(`Got: ${result}\n`);
            total++;
        }
    } catch (error) {
        console.log(`✗ Import test ERROR: ${error.message}\n`);
        total++;
    } finally {
        cleanupTestFiles();
    }
    
    console.log(`Results: ${passed}/${total} tests passed`);
}

if (require.main === module) {
    runTests();
}