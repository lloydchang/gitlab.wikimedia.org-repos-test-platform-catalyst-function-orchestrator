'use strict';

const {
	convertArrayToKnownTypedList,
	wrapInZ6,
	wrapInZ9
} = require( '../function-schemata/javascript/src/utils.js' );
const { getLanguageMap } = require( './builtins.js' );

const languageMap = getLanguageMap();

// ZIDs for the Wikidata-based types
const ITEM_TYPE = 'Z6001';
const LEXEME_FORM_TYPE = 'Z6004';
const LEXEME_FORM_IDENTITY = 'Z6004K1';
const LEXEME_FORM_LEXEME = 'Z6004K2';
const LEXEME_FORM_REPRESENTATIONS = 'Z6004K3';
const LEXEME_FORM_GRAMMATICAL_FEATURES = 'Z6004K4';
const LEXEME_TYPE = 'Z6005';
const LEXEME_IDENTITY = 'Z6005K1';
const LEXEME_LEMMAS = 'Z6005K2';
const LEXEME_LANGUAGE = 'Z6005K3';
const LEXEME_LEXICAL_CATEGORY = 'Z6005K4';
const LEXEME_FORMS = 'Z6005K7';

// TODO( T370072, T341628 ) Use these to support a more comprehensive retrieval & instantiation:
// const LEXEME_FORM_CLAIMS = 'Z6004K5';
// const LEXEME_CLAIMS = 'Z6005K5';
// const LEXEME_SENSES = 'Z6005K6';
// const PROPERTY_TYPE = 'Z6002';
// const STATEMENT_TYPE = 'Z6003';
// const LEXEME_SENSE = 'Z6006';

/**
 * Given the JSON returned from Wikidata for a lexeme, construct the corresponding ZObject
 * of type Wikidata lexeme.
 *
 * The thrown errors, indicating an invalid input, are defensive programming;
 * not supposed to happen.  A Lexeme should always have an ID, language, lexical
 * category, and at least one lemma. (But there can be Lexemes without forms and/or
 * senses.)
 *
 * See also:
 *   https://www.mediawiki.org/wiki/Wikibase/DataModel
 *   https://www.wikidata.org/wiki/Wikidata:Lexicographical_data/Documentation
 *   https://www.wikidata.org/wiki/Wikidata:Data_access
 *   https://www.mediawiki.org/wiki/Extension:WikibaseLexeme/Data_Model
 *   https://doc.wikimedia.org/WikibaseLexeme/master/php/md_docs_2topics_2json.html
 *   https://phabricator.wikimedia.org/T368654
 *
 * @param {Object} wdLexeme The JSON returned from Wikidata for a lexeme
 * @param {Function} logThis Logging function taking 2 arguments, level and message
 * @return {Object} A ZObject of type Wikidata lexeme, in normal form
 * @throws {Error} If wdLexeme is invalid (shouldn't happen)
 */
function convertLexeme( wdLexeme, logThis = null ) {
	const wfLexeme = { Z1K1: wrapInZ9( LEXEME_TYPE ) };

	if ( !wdLexeme.id ) {
		throw new Error( 'Lexeme from Wikidata has no id' );
	}
	wfLexeme[ LEXEME_IDENTITY ] = wrapInZ6( wdLexeme.id );

	if ( !wdLexeme.lemmas || Object.keys( wdLexeme.lemmas ).length === 0 ) {
		throw new Error( `Lexeme <${ wdLexeme.id }> has no lemmas` );
	}
	wfLexeme[ LEXEME_LEMMAS ] = convertLemmas( wdLexeme.lemmas, logThis );

	// We ignore the language element & take the language of the first lemma.
	wfLexeme[ LEXEME_LANGUAGE ] = getLexemeLanguage( wdLexeme );

	if ( !wdLexeme.lexicalCategory ) {
		throw new Error( `Lexeme <${ wdLexeme.id }> has no lexicalCategory` );
	}
	wfLexeme[ LEXEME_LEXICAL_CATEGORY ] = wrapInZ6( wdLexeme.lexicalCategory );

	// wfLexeme[ LEXEME_CLAIMS ] - TBD
	// wfLexeme[ LEXEME_SENSES ] - TBD

	const wfLexemeForms = [];
	if ( wdLexeme.forms ) {
		for ( const wdLexemeForm of wdLexeme.forms ) {
			wfLexemeForms.push( convertLexemeForm( wdLexemeForm ) );
		}
	}
	wfLexeme[ LEXEME_FORMS ] =
		convertArrayToKnownTypedList( wfLexemeForms, wrapInZ9( LEXEME_FORM_TYPE ) );

	return wfLexeme;
}

function convertLemmas( wdLemmas, logThis = null ) {
	const wfLemmas = [];
	for ( const key of Object.keys( wdLemmas ) ) {
		const wdLemma = wdLemmas[ key ];
		let wfLanguage;
		if ( wdLemma.language in languageMap ) {
			wfLanguage = wrapInZ9( languageMap[ wdLemma.language ] );
		} else {
			wfLanguage = makeZ60( wdLemma.language );
			if ( logThis ) {
				const logMessage = `No persistent Z60 for <${ wdLemma.language }>; making an inline Z60`;
				logThis( 'info', logMessage );
			}
		}
		wfLemmas.push( {
			Z1K1: wrapInZ9( 'Z11' ), // Monolingual text
			Z11K1: wfLanguage,
			Z11K2: wrapInZ6( wdLemma.value )
		} );
	}
	return {
		Z1K1: wrapInZ9( 'Z12' ),
		Z12K1: convertArrayToKnownTypedList( wfLemmas, wrapInZ9( 'Z11' ) )
	};
}

/**
 * Given the JSON returned from Wikidata for a lexeme form, construct the corresponding
 * ZObject of type Wikidata lexeme form.
 *
 * @param {Object} wdLexemeForm The JSON returned from Wikidata for a lexeme form
 * @param {Function} logThis Logging function taking 2 arguments, level and message
 * @return {Object} A ZObject of type Wikidata lexeme form, in normal form
 */
function convertLexemeForm( wdLexemeForm, logThis = null ) {
	const wfLexemeForm = { Z1K1: wrapInZ9( LEXEME_FORM_TYPE ) };

	if ( !wdLexemeForm.id ) {
		throw new Error( 'Lexeme form from Wikidata has no id' );
	}
	wfLexemeForm[ LEXEME_FORM_IDENTITY ] = wrapInZ6( wdLexemeForm.id );

	const lexemeId = wdLexemeForm.id.match( /^(L[1-9]\d*)-(F[1-9]\d*)$/ )[ 1 ];
	wfLexemeForm[ LEXEME_FORM_LEXEME ] = wrapInZ6( lexemeId );

	// Representations have the same structure as lemmas, so we can reuse convertLemmas().
	// Not sure whether there is guaranteed to be at least one representation; we construct
	// an empty object if needed, to avoid having a missing K3.
	const wdRepresentations = wdLexemeForm.representations || {};
	wfLexemeForm[ LEXEME_FORM_REPRESENTATIONS ] = convertLemmas( wdRepresentations, logThis );

	// Each grammatical feature is a QID
	const wfFeatures = [];
	if ( wdLexemeForm.grammaticalFeatures ) {
		for ( const feature of wdLexemeForm.grammaticalFeatures ) {
			wfFeatures.push( wrapInZ6( feature ) );
		}
	}
	wfLexemeForm[ LEXEME_FORM_GRAMMATICAL_FEATURES ] =
		convertArrayToKnownTypedList( wfFeatures, wrapInZ9( ITEM_TYPE ) );

	// wfLexemeForm[ LEXEME_FORM_CLAIMS ] - TBD

	return wfLexemeForm;
}

/**
 * Given the JSON returned from Wikidata for a lexeme, determine the most appropriate
 * Wikifunctions ZObject (of type Z60) representing the language of the lexeme.
 *
 * wdLexeme.language contains a QID. Because there's no perfect mapping from wdLexeme.language
 * to our Z60 instances, and it would be some effort to maintain such a mapping anyway, we
 * currently use a heuristic that should work for the vast majority of lexemes.
 *
 * If we fail to determine a known ZID (which should be very unusual), we return a
 * non-persistent Z60.
 *
 * See also: https://www.wikidata.org/wiki/Wikidata:Lexicographical_data/Documentation/Lexeme_languages
 * TODO( T373598 ): consider whether any other possible approaches might be better.
 *
 * @param {Object} wdLexeme The JSON returned from Wikidata for a lexeme
 * @param {Function} logThis Logging function taking 2 arguments, level and message
 * @return {Object} Z9/Reference or an instance of Z60 / Natural language
 */
function getLexemeLanguage( wdLexeme, logThis = null ) {
	const wdlemmas = wdLexeme.lemmas;
	// Get the IETF code from the first Lemma
	const code = Object.keys( wdlemmas )[ 0 ];
	if ( code in languageMap ) {
		return wrapInZ9( languageMap[ code ] );
	}

	if ( logThis ) {
		const logMessage = `No persistent Z60 for <${ code }> (lexeme <${ wdLexeme.id }>); making an inline Z60`;
		logThis( 'info', logMessage );
	}
	return makeZ60( code );
}

function makeZ60( code ) {
	return {
		Z1K1: wrapInZ9( 'Z60' ), // Natural language
		Z60K1: wrapInZ6( code )
	};
}

module.exports = {
	convertLexeme,
	convertLexemeForm
};
