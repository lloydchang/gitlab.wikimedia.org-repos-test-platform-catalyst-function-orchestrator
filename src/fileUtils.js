'use strict';

const fs = require( 'fs' );

function readJSON( fileName ) {
	// eslint-disable-next-line security/detect-non-literal-fs-filename
	return JSON.parse( fs.readFileSync( fileName, { encoding: 'utf8' } ) );
}

module.exports = { readJSON };
