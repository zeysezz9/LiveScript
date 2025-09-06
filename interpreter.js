class Environment {
    constructor(parent = null) {
        this.parent = parent;
        this.vars = new Map();
    }

    define(name, value) {
        this.vars.set(name, value);
    }

    get(name) {
        if (this.vars.has(name)) {
            return this.vars.get(name);
        }
        if (this.parent) {
            return this.parent.get(name);
        }
        throw new Error(`Undefined variable: ${name}`);
    }

    set(name, value) {
        if (this.vars.has(name)) {
            this.vars.set(name, value);
            return;
        }
        if (this.parent) {
            this.parent.set(name, value);
            return;
        }
        throw new Error(`Undefined variable: ${name}`);
    }
}

class EasyFunction {
    constructor(declaration, closure) {
        this.declaration = declaration;
        this.closure = closure;
    }

    call(interpreter, args) {
        const environment = new Environment(this.closure);
        
        // Привязка параметров
        for (let i = 0; i < this.declaration.params.length; i++) {
            const paramName = this.declaration.params[i];
            const argValue = i < args.length ? args[i] : null;
            environment.define(paramName, argValue);
        }

        try {
            interpreter.executeBlock(this.declaration.body, environment);
        } catch (error) {
            if (error instanceof ReturnValue) {
                return error.value;
            }
            throw error;
        }

        return null;
    }
}

class ReturnValue extends Error {
    constructor(value) {
        super();
        this.value = value;
    }
}

class Interpreter {
    constructor() {
        this.globals = new Environment();
        this.environment = this.globals;
        this.output = [];
        this.currentFile = null;
        this.easyscript = null; // Ссылка на главный интерпретатор для импортов
    }

    execute(ast, filePath = null) {
        this.output = [];
        this.currentFile = filePath;
        
        try {
            this.evaluate(ast);
            return this.output.join('\n');
        } catch (error) {
            return `Runtime Error: ${error.message}`;
        }
    }

    setEasyScript(easyscript) {
        this.easyscript = easyscript;
    }

    evaluate(node) {
        switch (node.type) {
            case 'Program':
                let result = null;
                for (const statement of node.body) {
                    result = this.evaluate(statement);
                }
                return result;

            case 'ImportStatement':
                if (!this.easyscript) {
                    throw new Error('Import not available in this context');
                }
                
                const moduleExports = this.easyscript.loadModule(node.path, this.currentFile);
                
                if (node.alias) {
                    // import "./module" as mod
                    this.environment.define(node.alias, moduleExports);
                } else {
                    // import "./module" - импорт всех экспортов в текущую область
                    for (const [key, value] of Object.entries(moduleExports)) {
                        this.environment.define(key, value);
                    }
                }
                return null;

            case 'Literal':
                return node.value;

            case 'ObjectLiteral':
                const obj = {};
                for (const [key, valueNode] of Object.entries(node.properties)) {
                    obj[key] = this.evaluate(valueNode);
                }
                return obj;

            case 'Identifier':
                try {
                    return this.environment.get(node.name);
                } catch (error) {
                    // Если переменная не найдена, создаем пустой объект для exports
                    if (node.name === 'exports') {
                        const exportsObj = {};
                        this.environment.define('exports', exportsObj);
                        return exportsObj;
                    }
                    throw error;
                }

            case 'MemberAccess':
                const object = this.evaluate(node.object);
                if (object !== null && object !== undefined && typeof object === 'object' && node.property in object) {
                    return object[node.property];
                } else if (object !== null && object !== undefined) {
                    // Возвращаем undefined для несуществующих свойств вместо ошибки
                    return undefined;
                }
                throw new Error(`Cannot access property ${node.property} of ${object}`);

            case 'MemberAssignment':
                const targetObj = this.evaluate(node.object);
                const assignValue = this.evaluate(node.value);
                if (targetObj !== null && targetObj !== undefined && typeof targetObj === 'object') {
                    targetObj[node.property] = assignValue;
                    return assignValue;
                }
                throw new Error(`Cannot assign to property ${node.property} of ${targetObj}`);

            case 'Binary':
                const left = this.evaluate(node.left);
                const right = this.evaluate(node.right);
                
                switch (node.operator) {
                    case '+': return left + right;
                    case '-': return left - right;
                    case '*': return left * right;
                    case '/': 
                        if (right === 0) throw new Error('Division by zero');
                        return left / right;
                    case '>': return left > right;
                    case '>=': return left >= right;
                    case '<': return left < right;
                    case '<=': return left <= right;
                    case '==': return left == right;
                    case '!=': return left != right;
                    default:
                        throw new Error(`Unknown binary operator: ${node.operator}`);
                }

            case 'Unary':
                const operand = this.evaluate(node.right);
                switch (node.operator) {
                    case '-': return -operand;
                    default:
                        throw new Error(`Unknown unary operator: ${node.operator}`);
                }

            case 'Assignment':
                const value = this.evaluate(node.value);
                try {
                    this.environment.set(node.name, value);
                } catch (error) {
                    // Если переменная не существует, создаем её
                    this.environment.define(node.name, value);
                }
                return value;

            case 'VarDeclaration':
                const initialValue = node.initializer ? this.evaluate(node.initializer) : null;
                this.environment.define(node.name, initialValue);
                return null;

            case 'FuncDeclaration':
                const func = new EasyFunction(node, this.environment);
                this.environment.define(node.name, func);
                return null;

            case 'Call':
                const callee = this.evaluate(node.callee);
                const args = node.args.map(arg => this.evaluate(arg));
                
                if (!(callee instanceof EasyFunction)) {
                    throw new Error('Can only call functions');
                }
                
                return callee.call(this, args);

            case 'IfStatement':
                const condition = this.evaluate(node.condition);
                if (this.isTruthy(condition)) {
                    return this.evaluate(node.thenBranch);
                } else if (node.elseBranch) {
                    return this.evaluate(node.elseBranch);
                }
                return null;

            case 'ForStatement':
                if (node.initializer) {
                    this.evaluate(node.initializer);
                }
                
                while (true) {
                    if (node.condition && !this.isTruthy(this.evaluate(node.condition))) {
                        break;
                    }
                    
                    this.evaluate(node.body);
                    
                    if (node.increment) {
                        this.evaluate(node.increment);
                    }
                }
                return null;

            case 'WhileStatement':
                while (this.isTruthy(this.evaluate(node.condition))) {
                    this.evaluate(node.body);
                }
                return null;

            case 'BlockStatement':
                this.executeBlock(node.statements, new Environment(this.environment));
                return null;

            case 'ReturnStatement':
                const returnValue = node.value ? this.evaluate(node.value) : null;
                throw new ReturnValue(returnValue);

            case 'PrintStatement':
                const printValue = this.evaluate(node.value);
                this.output.push(String(printValue));
                return null;

            case 'ExpressionStatement':
                return this.evaluate(node.expression);

            default:
                throw new Error(`Unknown node type: ${node.type}`);
        }
    }

    executeBlock(statements, environment) {
        const previous = this.environment;
        try {
            this.environment = environment;
            for (const statement of statements) {
                this.evaluate(statement);
            }
        } finally {
            this.environment = previous;
        }
    }

    isTruthy(value) {
        if (value === null || value === false) return false;
        return true;
    }
}

module.exports = Interpreter;