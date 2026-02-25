"use strict";
/**
 * Logger utility for forq CLI
 * Provides functions to log messages to console and log files
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.logger = exports.Logger = void 0;
var fs = __importStar(require("fs"));
var path = __importStar(require("path"));
var os = __importStar(require("os"));
// Create logs directory if it doesn't exist
var logsDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
}
// Log file paths
var CONVERSATION_LOG = path.join(logsDir, 'conversation.log');
var ERROR_LOG = path.join(logsDir, 'error.log');
var ACTION_LOG = path.join(logsDir, 'actions.log');
/**
 * Logger class for handling different types of logs
 */
var Logger = /** @class */ (function () {
    function Logger() {
    }
    /**
     * Log a message to the conversation log with timestamp
     * @param message The message to log
     */
    Logger.prototype.logConversation = function (message) {
        var timestamp = new Date().toISOString();
        var logEntry = "[".concat(timestamp, "] ").concat(message).concat(os.EOL);
        fs.appendFileSync(CONVERSATION_LOG, logEntry);
    };
    /**
     * Log an error to the error log with timestamp
     * @param error The error to log
     * @param context Additional context about the error
     */
    Logger.prototype.logError = function (error, context) {
        var timestamp = new Date().toISOString();
        var errorMessage = error instanceof Error ? "".concat(error.message, "\n").concat(error.stack) : error;
        var logEntry = "[".concat(timestamp, "] ").concat(context ? context + ': ' : '').concat(errorMessage).concat(os.EOL);
        fs.appendFileSync(ERROR_LOG, logEntry);
    };
    /**
     * Log an action to the actions log with timestamp
     * @param action The action performed
     * @param details Details about the action
     */
    Logger.prototype.logAction = function (action, details) {
        var timestamp = new Date().toISOString();
        var detailsStr = details ? JSON.stringify(details) : '';
        var logEntry = "[".concat(timestamp, "] ").concat(action, " ").concat(detailsStr).concat(os.EOL);
        fs.appendFileSync(ACTION_LOG, logEntry);
    };
    return Logger;
}());
exports.Logger = Logger;
// Export a singleton instance of the logger
exports.logger = new Logger();
