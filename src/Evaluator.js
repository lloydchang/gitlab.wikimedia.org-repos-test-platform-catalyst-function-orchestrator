'use strict';

const fetch = require( '../lib/fetch.js' );
const { convertWrappedZObjectToVersionedBinary } = require( '../function-schemata/javascript/src/binaryFormatter.js' );
const WebSocket = require( 'ws' );

const AVRO_SCHEMA_VERSION_ = '0.1.1';

function convertWrappedZObjectToCurrentVersionedBinary(
	functionCall, useReentrance, remainingTime, requestId ) {
	return convertWrappedZObjectToVersionedBinary(
		{
			zobject: functionCall,
			reentrant: useReentrance,
			remainingTime: remainingTime,
			requestId: requestId
		},
		/* version= */ AVRO_SCHEMA_VERSION_,
		/* enableTypeConverters= */ true );
}

/**
 * Function evaluator. Wraps API calls to the function-evaluator service, which
 * runs native code implementations.
 */
class Evaluator {
	constructor( evaluatorConfig, logger ) {
		this.logger_ = logger;
		this.useReentrance_ = evaluatorConfig.useReentrance;
		this.evaluatorWs_ = evaluatorConfig.evaluatorWs;
		if ( this.evaluatorWs_ === null && this.useReentrance_ ) {
			logger.log( 'warn',
				{
					message: 'useReentrance was specified but no websocket location was supplied; setting useReentrance to false',
					info: evaluatorConfig
				}
			);
			this.useReentrance_ = false;
		}
		this.evaluatorUri_ = evaluatorConfig.evaluatorUri;
		this.invariants_ = null;
		this.timeout_ = 10000; // wait 10 seconds
		this.programmingLanguages_ = Object.freeze( evaluatorConfig.programmingLanguages || [] );
		Object.defineProperty( this, 'programmingLanguages', {
			get: function () {
				return this.programmingLanguages_;
			}
		} );
	}

	async evaluate( functionCall ) {
		if ( this.useReentrance_ ) {
			return await this.evaluateReentrant_( functionCall );
		} else {
			return await this.evaluate_( functionCall );
		}
	}

	async evaluate_( functionCall ) {
		const binaryForm = convertWrappedZObjectToCurrentVersionedBinary(
			functionCall,
			this.useReentrance_,
			this.invariants_.getRemainingTime(),
			this.invariants_.requestId,
			true );

		this.invariants_.logger.log( 'debug',
			{ message: 'calling Evaluator in orchestrator...', requestId: this.invariants_.requestId }
		);

		const response = await fetch(
			this.evaluatorUri_, {
				method: 'POST',
				body: binaryForm,
				headers: this.determineHeaders()
			}
		);

		this.invariants_.logger.log( 'debug',
			{ message: '...finished calling Evaluator in orchestrator', requestId: this.invariants_.requestId }
		);

		return response;
	}

	/*
	 * Ignore the subsequent function for coverage purposes; we can't feasibly
	 * unit-test this functionality.
	 *
	 * TODO (T322056): Make EvaluatorStub able to recognize and handle multiple
	 * reentrant websocket-based function calls.
	 */
	// istanbul ignore next
	async evaluateReentrant_( functionCall ) {
		const evaluatePromise = this.evaluate_( functionCall );
		const client = new WebSocket( this.evaluatorWs_ );
		client.on( 'open', () => {
			this.logger_.log( 'info', { message: 'WS connection opened' } );
		} );
		client.on( 'message', async ( theMessage ) => {
			theMessage = theMessage.toString();
			this.logger_.log( 'info', { message: 'WS message received', info: theMessage } );
			if ( theMessage.startsWith( 'call' ) ) {
				const { orchestrate } = require( './orchestrate.js' );
				theMessage = theMessage.replace( /^call\s*/, '' );
				const Z7 = JSON.parse( theMessage );
				if ( this.invariants_.getRemainingTime() > 0 ) {
					this.invariants_.logger.log( 'debug',
						{ message: 'calling orchestrator...', requestId: this.invariants_.requestId }
					);

					const normalResult = ( await orchestrate(
						Z7, this.invariants_, /* implementationSelector= */ null,
						/* returnNormal= */ true ) ).Z22K1;

					this.invariants_.logger.log( 'debug',
						{ message: '...finished calling orchestrator', requestId: this.invariants_.requestId }
					);

					client.send( JSON.stringify( normalResult ) );
				}
				// TODO (T334485): Send a death threat to the evaluator if getRemainingTime
				// <= 0.
			}
		} );
		client.on( 'close', () => {
			this.logger_.log( 'info', { message: 'WS connection closed' } );
		} );
		const result = await evaluatePromise;
		// TODO: How to wait until connection opens?
		client.close();
		return result;
	}

	setInvariants( invariants ) {
		this.invariants_ = invariants;
	}

	determineHeaders() {
		const headers = {
			'Content-type': 'application/octet-stream',
			...( this.invariants_.orchestratorConfig.generateFunctionsMetrics && {
				'x-request-id': this.invariants_.requestId,
				...( this.invariants_.req.headers.traceparent &&
					{ traceparent: this.invariants_.req.headers.traceparent } ),
				...( this.invariants_.req.headers.tracestate &&
					{ tracestate: this.invariants_.req.headers.tracestate } )
			} )
		};

		return headers;
	}
}

module.exports = {
	convertWrappedZObjectToCurrentVersionedBinary,
	Evaluator
};
