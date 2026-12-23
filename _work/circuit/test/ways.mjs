export const WAYS = {
    asis: (t) => t + ' ',
    decl: (t) => t.replace('uniform float one;', 'uniform float one, nil;').replace(/^float ([a-z]\d+) = (-?\d+\.\d+(?:e-?\d+)?);$/gm, 'float $1 = $2 + nil;'),
    all: (t) => t.replace('uniform float one;', 'uniform float one, nil;').replace(/^(float )?([a-z]\d+) = (-?\d+\.\d+(?:e-?\d+)?);$/gm, '$1$2 = $3 + nil;'),
    plain: (t) => t.replace(/ \+ nil;/g, ';'),
};
