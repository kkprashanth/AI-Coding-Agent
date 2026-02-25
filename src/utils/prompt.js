"use strict";
/**
 * User Prompting Utilities
 * Provides functions to prompt users for input and confirmations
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
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.promptUser = promptUser;
exports.confirmPrompt = confirmPrompt;
exports.requestPermission = requestPermission;
exports.closePrompt = closePrompt;
var readline = __importStar(require("readline"));
var permissions_1 = require("./permissions");
var logger_1 = require("./logger");
// Create readline interface for user input
var rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
});
/**
 * Prompts the user with a question and returns their response
 *
 * @param question The question to ask the user
 * @returns Promise resolving to the user's response
 */
function promptUser(question) {
    return new Promise(function (resolve) {
        rl.question(question, function (answer) {
            resolve(answer.trim());
        });
    });
}
/**
 * Ask the user for a yes/no confirmation
 *
 * @param question The question to ask the user
 * @param defaultYes Whether the default answer is yes
 * @returns Promise resolving to boolean indicating user's choice
 */
function confirmPrompt(question_1) {
    return __awaiter(this, arguments, void 0, function (question, defaultYes) {
        var suffix, response;
        if (defaultYes === void 0) { defaultYes = false; }
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    suffix = defaultYes ? ' (Y/n): ' : ' (y/N): ';
                    return [4 /*yield*/, promptUser(question + suffix)];
                case 1:
                    response = _a.sent();
                    if (response === '') {
                        return [2 /*return*/, defaultYes];
                    }
                    return [2 /*return*/, response.toLowerCase() === 'y' || response.toLowerCase() === 'yes'];
            }
        });
    });
}
/**
 * Map of permission types to user-friendly descriptions
 */
var permissionDescriptions = (_a = {},
    _a[permissions_1.PermissionType.FileSystem] = 'read and modify files',
    _a[permissions_1.PermissionType.ShellCommand] = 'execute shell commands',
    _a[permissions_1.PermissionType.NetworkAccess] = 'access network resources',
    _a[permissions_1.PermissionType.Embedding] = 'create embeddings for semantic search',
    _a);
/**
 * Asks the user for permission to perform a sensitive operation
 * This is the UI-facing part of the permission system
 *
 * @param toolName Name of the tool requesting permission
 * @param permissionType Type of permission being requested
 * @param scope Optional scope for the permission (e.g. directory path)
 * @param reason Optional reason for requesting permission
 * @param requestId Optional ID for the permission request (for resolving pending permission)
 * @returns Promise resolving to boolean indicating if permission was granted
 */
function requestPermission(toolName, permissionType, scope, reason, requestId) {
    return __awaiter(this, void 0, void 0, function () {
        var description, scopeText, reasonText, question, result;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    description = permissionDescriptions[permissionType] || permissionType;
                    scopeText = scope ? " in \"".concat(scope, "\"") : '';
                    reasonText = reason ? "\nReason: ".concat(reason) : '';
                    question = "\n\uD83D\uDD12 Permission Required \uD83D\uDD12\nThe tool \"".concat(toolName, "\" needs permission to ").concat(description).concat(scopeText, ".").concat(reasonText, "\n\nGrant permission?");
                    console.log('\n'); // Add some spacing
                    return [4 /*yield*/, confirmPrompt(question, false)];
                case 1:
                    result = _a.sent();
                    logger_1.logger.logAction('Permission Request Response', {
                        tool: toolName,
                        type: permissionType,
                        scope: scope || 'global',
                        granted: result,
                    });
                    // If this request has an ID, resolve the pending promise
                    if (requestId) {
                        (0, permissions_1.resolvePermissionRequest)(requestId, result);
                    }
                    return [2 /*return*/, result];
            }
        });
    });
}
/**
 * Cleanup resources used by the prompting system
 */
function closePrompt() {
    rl.close();
}
