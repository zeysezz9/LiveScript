class Parser {
    constructor() {
        this.tokens = [];
        this.current = 0;
    }

    parse(tokens) {
        this.tokens = tokens;
        this.current = 0;
        return this.program();
    }

    program() {
        const statements = [];
        while (!this.isAtEnd()) {
            if (this.peek().type === 'EOF') break;
            statements.push(this.statement());
        }
        return { type: 'Program', body: statements };
    }

    statement() {
        if (this.match('KEYWORD')) {
            switch (this.previous().value) {
                case 'import':
                    return this.importStatement();
                case 'var':
                    return this.varDeclaration();
                case 'func':
                    return this.funcDeclaration();
                case 'if':
                    return this.ifStatement();
                case 'for':
                    return this.forStatement();
                case 'while':
                    return this.whileStatement();
                case 'return':
                    return this.returnStatement();
                case 'print':
                    return this.printStatement();
                case 'exports':
                    return this.exportStatement();
            }
        }
        return this.expressionStatement();
    }

    exportStatement() {
        this.consume('DOT', 'Expected "." after exports');
        const name = this.consume('IDENTIFIER', 'Expected property name after exports.').value;
        this.consume('ASSIGN', 'Expected "=" after exports property');
        const value = this.expression();
        this.consumeOptional('SEMICOLON');
        return {
            type: 'ExportStatement',
            name: name,
            value: value
        };
    }

    importStatement() {
        const path = this.consume('STRING', 'Expected module path after import').value;
        
        let alias = null;
        if (this.match('KEYWORD') && this.previous().value === 'as') {
            alias = this.consume('IDENTIFIER', 'Expected identifier after "as"').value;
        }
        
        this.consumeOptional('SEMICOLON');
        return {
            type: 'ImportStatement',
            path: path,
            alias: alias
        };
    }

    varDeclaration() {
        const name = this.consume('IDENTIFIER', 'Expected variable name').value;
        let initializer = null;
        
        if (this.match('ASSIGN')) {
            initializer = this.expression();
        }
        
        this.consumeOptional('SEMICOLON');
        return { type: 'VarDeclaration', name, initializer };
    }

    funcDeclaration() {
        const name = this.consume('IDENTIFIER', 'Expected function name').value;
        this.consume('LPAREN', 'Expected "(" after function name');
        
        const params = [];
        if (!this.check('RPAREN')) {
            do {
                params.push(this.consume('IDENTIFIER', 'Expected parameter name').value);
            } while (this.match('COMMA'));
        }
        
        this.consume('RPAREN', 'Expected ")" after parameters');
        this.consume('LBRACE', 'Expected "{" before function body');
        
        const body = [];
        while (!this.check('RBRACE') && !this.isAtEnd()) {
            body.push(this.statement());
        }
        
        this.consume('RBRACE', 'Expected "}" after function body');
        return { type: 'FuncDeclaration', name, params, body };
    }

    ifStatement() {
        this.consume('LPAREN', 'Expected "(" after "if"');
        const condition = this.expression();
        this.consume('RPAREN', 'Expected ")" after if condition');
        
        const thenBranch = this.blockStatement();
        let elseBranch = null;
        
        if (this.match('KEYWORD') && this.previous().value === 'else') {
            elseBranch = this.blockStatement();
        } else {
            this.current--; // откат, если не else
        }
        
        return { type: 'IfStatement', condition, thenBranch, elseBranch };
    }

    forStatement() {
        this.consume('LPAREN', 'Expected "(" after "for"');
        
        let initializer = null;
        if (this.match('KEYWORD') && this.previous().value === 'var') {
            initializer = this.varDeclaration();
        } else if (!this.check('SEMICOLON')) {
            initializer = this.expressionStatement();
        }
        
        let condition = null;
        if (!this.check('SEMICOLON')) {
            condition = this.expression();
        }
        this.consume('SEMICOLON', 'Expected ";" after for condition');
        
        let increment = null;
        if (!this.check('RPAREN')) {
            increment = this.expression();
        }
        this.consume('RPAREN', 'Expected ")" after for clauses');
        
        const body = this.blockStatement();
        
        return { type: 'ForStatement', initializer, condition, increment, body };
    }

    whileStatement() {
        this.consume('LPAREN', 'Expected "(" after "while"');
        const condition = this.expression();
        this.consume('RPAREN', 'Expected ")" after while condition');
        const body = this.blockStatement();
        
        return { type: 'WhileStatement', condition, body };
    }

    returnStatement() {
        let value = null;
        if (!this.check('SEMICOLON')) {
            value = this.expression();
        }
        this.consumeOptional('SEMICOLON');
        return { type: 'ReturnStatement', value };
    }

    printStatement() {
        this.consume('LPAREN', 'Expected "(" after "print"');
        const value = this.expression();
        this.consume('RPAREN', 'Expected ")" after print argument');
        this.consumeOptional('SEMICOLON');
        return { type: 'PrintStatement', value };
    }

    blockStatement() {
        if (this.match('LBRACE')) {
            const statements = [];
            while (!this.check('RBRACE') && !this.isAtEnd()) {
                statements.push(this.statement());
            }
            this.consume('RBRACE', 'Expected "}" after block');
            return { type: 'BlockStatement', statements };
        }
        return this.statement();
    }

    expressionStatement() {
        const expr = this.expression();
        this.consumeOptional('SEMICOLON');
        return { type: 'ExpressionStatement', expression: expr };
    }

    expression() {
        return this.assignment();
    }

    assignment() {
        const expr = this.logicalOr();
        
        if (this.match('ASSIGN')) {
            const value = this.assignment();
            if (expr.type === 'Identifier') {
                return { type: 'Assignment', name: expr.name, value };
            } else if (expr.type === 'MemberAccess') {
                return { type: 'MemberAssignment', object: expr.object, property: expr.property, value };
            }
            throw new Error('Invalid assignment target');
        }
        
        return expr;
    }

    logicalOr() {
        return this.comparison();
    }

    comparison() {
        let expr = this.addition();
        
        while (this.match('GREATER', 'GREATER_EQUAL', 'LESS', 'LESS_EQUAL', 'EQUAL', 'NOT_EQUAL')) {
            const operator = this.previous().value;
            const right = this.addition();
            expr = { type: 'Binary', left: expr, operator, right };
        }
        
        return expr;
    }

    addition() {
        let expr = this.multiplication();
        
        while (this.match('PLUS', 'MINUS')) {
            const operator = this.previous().value;
            const right = this.multiplication();
            expr = { type: 'Binary', left: expr, operator, right };
        }
        
        return expr;
    }

    multiplication() {
        let expr = this.unary();
        
        while (this.match('MULTIPLY', 'DIVIDE')) {
            const operator = this.previous().value;
            const right = this.unary();
            expr = { type: 'Binary', left: expr, operator, right };
        }
        
        return expr;
    }

    unary() {
        if (this.match('MINUS')) {
            const operator = this.previous().value;
            const right = this.unary();
            return { type: 'Unary', operator, right };
        }
        
        return this.call();
    }

    call() {
        let expr = this.primary();
        
        while (true) {
            if (this.match('LPAREN')) {
                expr = this.finishCall(expr);
            } else if (this.match('DOT')) {
                const property = this.consume('IDENTIFIER', 'Expected property name after "."').value;
                expr = { type: 'MemberAccess', object: expr, property };
            } else {
                break;
            }
        }
        
        return expr;
    }

    finishCall(callee) {
        const args = [];
        if (!this.check('RPAREN')) {
            do {
                args.push(this.expression());
            } while (this.match('COMMA'));
        }
        
        this.consume('RPAREN', 'Expected ")" after arguments');
        return { type: 'Call', callee, args };
    }

    primary() {
        if (this.match('KEYWORD')) {
            const value = this.previous().value;
            if (value === 'true') return { type: 'Literal', value: true };
            if (value === 'false') return { type: 'Literal', value: false };
            if (value === 'null') return { type: 'Literal', value: null };
        }
        
        if (this.match('NUMBER')) {
            return { type: 'Literal', value: this.previous().value };
        }
        
        if (this.match('STRING')) {
            return { type: 'Literal', value: this.previous().value };
        }
        
        if (this.match('IDENTIFIER')) {
            return { type: 'Identifier', name: this.previous().value };
        }
        
        if (this.match('LPAREN')) {
            const expr = this.expression();
            this.consume('RPAREN', 'Expected ")" after expression');
            return expr;
        }
        
        // Объектные литералы
        if (this.match('LBRACE')) {
            const properties = {};
            
            // Поддержка пустых объектов {}
            if (this.check('RBRACE')) {
                this.consume('RBRACE', 'Expected "}"');
                return { type: 'ObjectLiteral', properties };
            }
            
            if (!this.check('RBRACE')) {
                do {
                    // Ключ может быть строкой или идентификатором
                    let key;
                    if (this.check('STRING')) {
                        key = this.advance().value;
                    } else if (this.check('IDENTIFIER')) {
                        key = this.advance().value;
                    } else {
                        throw new Error('Expected property name');
                    }
                    
                    this.consume('COLON', 'Expected ":" after property name');
                    const value = this.expression();
                    properties[key] = value;
                } while (this.match('COMMA'));
            }
            
            this.consume('RBRACE', 'Expected "}" after object literal');
            return { type: 'ObjectLiteral', properties };
        }
        
        throw new Error(`Unexpected token: ${this.peek().value || this.peek().type}`);
    }

    // Вспомогательные методы
    match(...types) {
        for (const type of types) {
            if (this.check(type)) {
                this.advance();
                return true;
            }
        }
        return false;
    }

    check(type) {
        if (this.isAtEnd()) return false;
        return this.peek().type === type;
    }

    advance() {
        if (!this.isAtEnd()) this.current++;
        return this.previous();
    }

    isAtEnd() {
        return this.current >= this.tokens.length || this.peek().type === 'EOF';
    }

    peek() {
        return this.tokens[this.current] || { type: 'EOF' };
    }

    previous() {
        return this.tokens[this.current - 1];
    }

    consume(type, message) {
        if (this.check(type)) return this.advance();
        throw new Error(`${message}. Got: ${this.peek().value || this.peek().type}`);
    }

    consumeOptional(type) {
        if (this.check(type)) this.advance();
    }
}

module.exports = Parser;