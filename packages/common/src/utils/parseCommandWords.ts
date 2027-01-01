export function parseCommandWords(command: string): string[] {
    const words: string[] = [];
    let word = '';
    let quote: 'single' | 'double' | undefined;
    let wordStarted = false;

    for (let index = 0; index < command.length; index += 1) {
        const character = command[index];

        if (quote === 'single') {
            if (character === "'") {
                quote = undefined;
            } else {
                word += character;
            }
            continue;
        }

        if (quote === 'double') {
            if (character === '"') {
                quote = undefined;
                continue;
            }

            if (character === '\\') {
                const nextCharacter = command.charAt(index + 1);
                if (nextCharacter.length === 0) {
                    throw new SyntaxError('Trailing escape in command');
                }

                if (nextCharacter === '\n') {
                    index += 1;
                    continue;
                }
                if (nextCharacter === '\r' && command[index + 2] === '\n') {
                    index += 2;
                    continue;
                }

                if (
                    nextCharacter === '"'
                    || nextCharacter === '\\'
                    || nextCharacter === '$'
                    || nextCharacter === '`'
                ) {
                    word += nextCharacter;
                } else {
                    word += `\\${nextCharacter}`;
                }
                index += 1;
                continue;
            }

            word += character;
            continue;
        }

        if (/[ \t\n\r]/.test(character)) {
            if (wordStarted) {
                words.push(word);
                word = '';
                wordStarted = false;
            }
            continue;
        }

        if (character === "'") {
            quote = 'single';
            wordStarted = true;
            continue;
        }

        if (character === '"') {
            quote = 'double';
            wordStarted = true;
            continue;
        }

        if (character === '\\') {
            const nextCharacter = command.charAt(index + 1);
            if (nextCharacter.length === 0) {
                throw new SyntaxError('Trailing escape in command');
            }

            if (nextCharacter === '\n') {
                index += 1;
                continue;
            }
            if (nextCharacter === '\r' && command[index + 2] === '\n') {
                index += 2;
                continue;
            }

            word += nextCharacter;
            wordStarted = true;
            index += 1;
            continue;
        }

        word += character;
        wordStarted = true;
    }

    if (quote !== undefined) {
        throw new SyntaxError('Unterminated quote in Compose command');
    }

    if (wordStarted) {
        words.push(word);
    }

    return words;
}
