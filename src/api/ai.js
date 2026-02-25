"use strict";
/**
 * AI API Integration
 * Handles interactions with the Google Gemini API
 */
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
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
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
var __asyncValues = (this && this.__asyncValues) || function (o) {
    if (!Symbol.asyncIterator) throw new TypeError("Symbol.asyncIterator is not defined.");
    var m = o[Symbol.asyncIterator], i;
    return m ? m.call(o) : (o = typeof __values === "function" ? __values(o) : o[Symbol.iterator](), i = {}, verb("next"), verb("throw"), verb("return"), i[Symbol.asyncIterator] = function () { return this; }, i);
    function verb(n) { i[n] = o[n] && function (v) { return new Promise(function (resolve, reject) { v = o[n](v), settle(resolve, reject, v.done, v.value); }); }; }
    function settle(resolve, reject, d, v) { Promise.resolve(v).then(function(v) { resolve({ value: v, done: d }); }, reject); }
};
var __spreadArray = (this && this.__spreadArray) || function (to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++) {
        if (ar || !(i in from)) {
            if (!ar) ar = Array.prototype.slice.call(from, 0, i);
            ar[i] = from[i];
        }
    }
    return to.concat(ar || Array.prototype.slice.call(from));
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.queryAI = queryAI;
exports.streamAI = streamAI;
exports.sendToolResultToAI = sendToolResultToAI;
var genai_1 = require("@google/genai");
var dotenv = __importStar(require("dotenv"));
var tools_1 = require("../tools");
var logger_1 = require("../utils/logger");
var chalk_1 = __importDefault(require("chalk"));
// Load environment variables
dotenv.config();
// Set up Gemini client with API key
var apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
    console.error(chalk_1.default.red('Error: GEMINI_API_KEY environment variable is required. Set it in .env file.'));
    process.exit(1);
}
var ai = new genai_1.GoogleGenAI({
    apiKey: apiKey,
});
/**
 * Default AI configuration
 */
var DEFAULT_AI_OPTIONS = {
    model: 'gemini-2.5-flash',
    maxTokens: 8192,
    temperature: 1,
};
/**
 * Convert Forq messages to Gemini format
 */
function convertToGeminiMessages(messages, debug) {
    if (debug === void 0) { debug = false; }
    var result = [];
    for (var _i = 0, messages_1 = messages; _i < messages_1.length; _i++) {
        var msg = messages_1[_i];
        // Skip system messages as they're handled separately
        if (msg.role === 'system')
            continue;
        var role = msg.role === 'assistant' ? 'model' : 'user';
        // Handle tool results
        if (msg.role === 'user' && msg.content && Array.isArray(msg.content)) {
            var toolResultBlock = msg.content.find(function (c) { return c.type === 'tool_result'; });
            if (toolResultBlock) {
                var contentObj = void 0;
                try {
                    contentObj = JSON.parse(toolResultBlock.content);
                }
                catch (e) {
                    contentObj = { result: toolResultBlock.content };
                }
                result.push({
                    role: 'user',
                    parts: [{
                            functionResponse: {
                                name: toolResultBlock.tool_use_id, // we stored the tool name here in the new flow
                                response: contentObj
                            }
                        }]
                });
                continue;
            }
        }
        // Handle assistant tool use
        if (msg.role === 'assistant' && msg.content && Array.isArray(msg.content)) {
            var parts = [];
            var hasText = false;
            var hasToolCall = false;
            for (var _a = 0, _b = msg.content; _a < _b.length; _a++) {
                var block = _b[_a];
                if (block.type === 'text') {
                    parts.push({ text: block.text });
                    hasText = true;
                }
                else if (block.type === 'tool_use') {
                    parts.push({
                        functionCall: {
                            name: block.name,
                            args: block.input || {}
                        }
                    });
                    hasToolCall = true;
                }
            }
            if (parts.length > 0) {
                result.push({ role: 'model', parts: parts });
            }
            continue;
        }
        // Standard text message
        var textContent = '';
        if (typeof msg.content === 'string') {
            textContent = msg.content;
        }
        else if (Array.isArray(msg.content)) {
            // Just extract text blocks if it's an array
            textContent = msg.content
                .filter(function (c) { return c.type === 'text'; })
                .map(function (c) { return c.text; })
                .join('\n');
        }
        if (textContent) {
            result.push({
                role: role,
                parts: [{ text: textContent }]
            });
        }
    }
    return result;
}
/**
 * Extract system message from messages array
 */
function extractSystemMessage(messages) {
    var systemMessage = messages.find(function (msg) { return msg.role === 'system'; });
    if (!systemMessage)
        return undefined;
    if (typeof systemMessage.content === 'string') {
        return systemMessage.content;
    }
    return undefined;
}
function convertJsonSchemaToGeminiSchema(schema) {
    if (!schema)
        return { type: genai_1.Type.STRING };
    var typeMapping = {
        'string': genai_1.Type.STRING,
        'number': genai_1.Type.NUMBER,
        'integer': genai_1.Type.INTEGER,
        'boolean': genai_1.Type.BOOLEAN,
        'array': genai_1.Type.ARRAY,
        'object': genai_1.Type.OBJECT,
    };
    var outSchema = {
        type: typeMapping[schema.type] || genai_1.Type.STRING,
        description: schema.description,
    };
    if (schema.type === 'object' && schema.properties) {
        outSchema.properties = {};
        for (var _i = 0, _a = Object.entries(schema.properties); _i < _a.length; _i++) {
            var _b = _a[_i], key = _b[0], val = _b[1];
            outSchema.properties[key] = convertJsonSchemaToGeminiSchema(val);
        }
        if (schema.required) {
            outSchema.required = schema.required;
        }
    }
    if (schema.type === 'array' && schema.items) {
        outSchema.items = convertJsonSchemaToGeminiSchema(schema.items);
    }
    return outSchema;
}
/**
 * Convert our internal tool schema format to Gemini's expected format
 */
function convertToGeminiTools(toolsSchema) {
    if (toolsSchema.length === 0)
        return [];
    var functionDeclarations = toolsSchema.map(function (tool) {
        return {
            name: tool.function.name,
            description: tool.function.description,
            parameters: convertJsonSchemaToGeminiSchema(tool.function.parameters)
        };
    });
    return [{ functionDeclarations: functionDeclarations }];
}
/**
 * Extract tool calls from Gemini API response
 */
function extractToolCallsFromResponse(response) {
    var toolCalls = [];
    if (response.functionCalls && response.functionCalls.length > 0) {
        for (var _i = 0, _a = response.functionCalls; _i < _a.length; _i++) {
            var call = _a[_i];
            toolCalls.push({
                name: call.name,
                parameters: call.args || {}
            });
            logger_1.logger.logAction('Tool Call Detected', {
                tool: call.name,
                parameters: JSON.stringify(call.args),
            });
        }
    }
    return toolCalls;
}
/**
 * Query the AI with a series of messages
 */
function queryAI(messages, options) {
    return __awaiter(this, void 0, void 0, function () {
        var geminiMessages, systemPrompt, mergedOptions, tools, requestParams, response, responseText, toolCalls, stopReason, error_1;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    _a.trys.push([0, 2, , 3]);
                    geminiMessages = convertToGeminiMessages(messages);
                    systemPrompt = extractSystemMessage(messages);
                    mergedOptions = __assign(__assign({}, DEFAULT_AI_OPTIONS), options);
                    tools = convertToGeminiTools((0, tools_1.getToolsSchema)());
                    requestParams = {
                        contents: geminiMessages,
                        config: {
                            systemInstruction: systemPrompt ? { parts: [{ text: systemPrompt }] } : undefined,
                            temperature: mergedOptions.temperature,
                            maxOutputTokens: mergedOptions.maxTokens,
                            tools: tools.length > 0 ? tools : undefined
                        }
                    };
                    return [4 /*yield*/, ai.models.generateContent(__assign({ model: mergedOptions.model || DEFAULT_AI_OPTIONS.model }, requestParams))];
                case 1:
                    response = _a.sent();
                    responseText = response.text || '';
                    toolCalls = extractToolCallsFromResponse(response);
                    logger_1.logger.logConversation("AI Response: ".concat(responseText));
                    stopReason = 'stop';
                    if (toolCalls.length > 0) {
                        stopReason = 'tool_use';
                    }
                    return [2 /*return*/, {
                            text: responseText,
                            toolCalls: toolCalls,
                            stopReason: stopReason,
                            // We use the tool name as the toolUseId for Gemini to map responses back
                            toolUseId: toolCalls.length > 0 ? toolCalls[0].name : undefined,
                        }];
                case 2:
                    error_1 = _a.sent();
                    logger_1.logger.logError(error_1, 'AI API Error');
                    return [2 /*return*/, {
                            text: "Error communicating with AI: ".concat(error_1.message),
                            toolCalls: [],
                            stopReason: 'error',
                        }];
                case 3: return [2 /*return*/];
            }
        });
    });
}
/**
 * Stream AI response to a callback function
 */
function streamAI(messages, onChunk, onComplete, options) {
    return __awaiter(this, void 0, void 0, function () {
        var geminiMessages, systemPrompt, mergedOptions, tools, requestParams, responseStream, fullResponseText, toolCalls, _a, responseStream_1, responseStream_1_1, chunk, extracted, e_1_1, stopReason, aiResponse, error_2, errorResponse;
        var _b, e_1, _c, _d;
        return __generator(this, function (_e) {
            switch (_e.label) {
                case 0:
                    _e.trys.push([0, 16, , 19]);
                    geminiMessages = convertToGeminiMessages(messages);
                    systemPrompt = extractSystemMessage(messages);
                    mergedOptions = __assign(__assign({}, DEFAULT_AI_OPTIONS), options);
                    tools = convertToGeminiTools((0, tools_1.getToolsSchema)());
                    requestParams = {
                        contents: geminiMessages,
                        config: {
                            systemInstruction: systemPrompt ? { parts: [{ text: systemPrompt }] } : undefined,
                            temperature: mergedOptions.temperature,
                            maxOutputTokens: mergedOptions.maxTokens,
                            tools: tools.length > 0 ? tools : undefined
                        }
                    };
                    return [4 /*yield*/, ai.models.generateContentStream(__assign({ model: mergedOptions.model || DEFAULT_AI_OPTIONS.model }, requestParams))];
                case 1:
                    responseStream = _e.sent();
                    fullResponseText = '';
                    toolCalls = [];
                    _e.label = 2;
                case 2:
                    _e.trys.push([2, 7, 8, 13]);
                    _a = true, responseStream_1 = __asyncValues(responseStream);
                    _e.label = 3;
                case 3: return [4 /*yield*/, responseStream_1.next()];
                case 4:
                    if (!(responseStream_1_1 = _e.sent(), _b = responseStream_1_1.done, !_b)) return [3 /*break*/, 6];
                    _d = responseStream_1_1.value;
                    _a = false;
                    chunk = _d;
                    if (chunk.text) {
                        onChunk(chunk.text);
                        fullResponseText += chunk.text;
                    }
                    if (chunk.functionCalls && chunk.functionCalls.length > 0) {
                        extracted = extractToolCallsFromResponse(chunk);
                        toolCalls.push.apply(toolCalls, extracted);
                    }
                    _e.label = 5;
                case 5:
                    _a = true;
                    return [3 /*break*/, 3];
                case 6: return [3 /*break*/, 13];
                case 7:
                    e_1_1 = _e.sent();
                    e_1 = { error: e_1_1 };
                    return [3 /*break*/, 13];
                case 8:
                    _e.trys.push([8, , 11, 12]);
                    if (!(!_a && !_b && (_c = responseStream_1.return))) return [3 /*break*/, 10];
                    return [4 /*yield*/, _c.call(responseStream_1)];
                case 9:
                    _e.sent();
                    _e.label = 10;
                case 10: return [3 /*break*/, 12];
                case 11:
                    if (e_1) throw e_1.error;
                    return [7 /*endfinally*/];
                case 12: return [7 /*endfinally*/];
                case 13:
                    stopReason = 'stop';
                    if (toolCalls.length > 0) {
                        stopReason = 'tool_use';
                    }
                    logger_1.logger.logConversation("AI Response: ".concat(fullResponseText));
                    aiResponse = {
                        text: fullResponseText,
                        toolCalls: toolCalls,
                        stopReason: stopReason,
                        toolUseId: toolCalls.length > 0 ? toolCalls[0].name : undefined,
                    };
                    if (!onComplete) return [3 /*break*/, 15];
                    return [4 /*yield*/, onComplete(aiResponse)];
                case 14:
                    _e.sent();
                    _e.label = 15;
                case 15: return [2 /*return*/, aiResponse];
                case 16:
                    error_2 = _e.sent();
                    logger_1.logger.logError(error_2, 'AI Streaming Error');
                    onChunk("Error streaming from AI: ".concat(error_2.message));
                    errorResponse = {
                        text: "Error streaming from AI: ".concat(error_2.message),
                        toolCalls: [],
                        stopReason: 'error',
                    };
                    if (!onComplete) return [3 /*break*/, 18];
                    return [4 /*yield*/, onComplete(errorResponse)];
                case 17:
                    _e.sent();
                    _e.label = 18;
                case 18: return [2 /*return*/, errorResponse];
                case 19: return [2 /*return*/];
            }
        });
    });
}
/**
 * Send a tool result back to the AI
 */
function sendToolResultToAI(messages, toolResult, toolUseId, // This is the tool name for Gemini
options) {
    return __awaiter(this, void 0, void 0, function () {
        var messagesCopy, toolResultMessage, validMessages, error_3;
        var _a;
        return __generator(this, function (_b) {
            switch (_b.label) {
                case 0:
                    _b.trys.push([0, 2, , 3]);
                    if (!toolResult.success && ((_a = toolResult.error) === null || _a === void 0 ? void 0 : _a.includes('Permission denied'))) {
                        logger_1.logger.logAction('Tool Permission Denied', {
                            toolName: toolResult.toolName,
                            error: toolResult.error,
                        });
                        return [2 /*return*/, {
                                text: "The tool execution was stopped because permission was denied: ".concat(toolResult.error),
                                toolCalls: [],
                                stopReason: 'permission_denied',
                            }];
                    }
                    messagesCopy = __spreadArray([], messages, true);
                    toolResultMessage = {
                        role: 'user',
                        content: [
                            __assign({ type: 'tool_result', tool_use_id: toolResult.toolName, content: toolResult.error
                                    ? JSON.stringify({ error: toolResult.error })
                                    : JSON.stringify(toolResult.result || {}) }, (toolResult.error ? { is_error: true } : {})),
                        ],
                    };
                    messagesCopy.push(toolResultMessage);
                    validMessages = messagesCopy.filter(function (msg) { return msg.content || msg.role === 'system'; });
                    return [4 /*yield*/, streamAI(validMessages, function (text) {
                            // we could stream here, but usually for tool callbacks we just let it run or stream chunks via stdout directly in REPL
                            // The REPL currently awaits sendToolResultToAI and only logs the final response, but it could be updated to stream
                        }, undefined, options)];
                case 1: 
                // Use streamAI for recursive handling
                return [2 /*return*/, _b.sent()];
                case 2:
                    error_3 = _b.sent();
                    logger_1.logger.logError(error_3, 'AI Tool Result Error');
                    return [2 /*return*/, {
                            text: "Error sending tool result to AI: ".concat(error_3.message),
                            toolCalls: [],
                            stopReason: 'error',
                        }];
                case 3: return [2 /*return*/];
            }
        });
    });
}
