class Lexer {
    constructor() {
        this.keywords = new Set([
            'var', 'func', 'if', 'else', 'for', 'while', 
            'return', 'print', 'true', 'false', 'null',
            'import', 'as', 'exports'
        ]);
    }

    tokenize(code) {
        const tokens = [];
        let current = 0;
        
        while (current < code.length) {
            let char = code[current];
            
            // Пропуск пробелов
            if (/\s/.test(char)) {
                current++;
                continue;
            }
            
            // Комментарии
            if (char === '/' && code[current + 1] === '/') {
                while (char !== '\n' && current < code.length) {
                    current++;
                    char = code[current];
                }
                continue;
            }
            
            // Числа
            if (/\d/.test(char)) {
                let value = '';
                while (/[\d.]/.test(char) && current < code.length) {
                    value += char;
                    current++;
                    char = code[current];
                }
                tokens.push({ type: 'NUMBER', value: parseFloat(value) });
                continue;
            }
            
            // Строки
            if (char === '"' || char === "'") {
                const quote = char;
                let value = '';
                current++; // пропустить открывающую кавычку
                char = code[current];
                
                while (char !== quote && current < code.length) {
                    if (char === '\\' && current + 1 < code.length) {
                        current++;
                        char = code[current];
                        // Поддержка escape-последовательностей
                        switch (char) {
                            case 'n': value += '\n'; break;
                            case 't': value += '\t'; break;
                            case 'r': value += '\r'; break;
                            case '\\': value += '\\'; break;
                            case '"': value += '"'; break;
                            case "'": value += "'"; break;
                            default: value += char; break;
                        }
                    } else {
                        value += char;
                    }
                    current++;
                    char = code[current];
                }
                
                current++; // пропустить закрывающую кавычку
                tokens.push({ type: 'STRING', value });
                continue;
            }
            
            // Идентификаторы и ключевые слова
            if (/[a-zA-Z_]/.test(char)) {
                let value = '';
                while (/[a-zA-Z0-9_]/.test(char) && current < code.length) {
                    value += char;
                    current++;
                    char = code[current];
                }
                
                const type = this.keywords.has(value) ? 'KEYWORD' : 'IDENTIFIER';
                tokens.push({ type, value });
                continue;
            }
            
            // Операторы и символы
            const operators = {
                '+': 'PLUS', '-': 'MINUS', '*': 'MULTIPLY', '/': 'DIVIDE',
                '=': 'ASSIGN', '==': 'EQUAL', '!=': 'NOT_EQUAL',
                '<': 'LESS', '>': 'GREATER', '<=': 'LESS_EQUAL', '>=': 'GREATER_EQUAL',
                '(': 'LPAREN', ')': 'RPAREN', '{': 'LBRACE', '}': 'RBRACE',
                ';': 'SEMICOLON', ',': 'COMMA', '.': 'DOT'
            };
            
            // Двухсимвольные операторы
            const twoChar = code.substring(current, current + 2);
            if (operators[twoChar]) {
                tokens.push({ type: operators[twoChar], value: twoChar });
                current += 2;
                continue;
            }
            
            // Односимвольные операторы
            if (operators[char]) {
                tokens.push({ type: operators[char], value: char });
                current++;
                continue;
            }
            
            throw new Error(`Unexpected character: ${char} at position ${current}`);
        }
        
        tokens.push({ type: 'EOF' });
        return tokens;
    }
}

module.exports = Lexer;