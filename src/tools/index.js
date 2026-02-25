"use strict";
/**
 * Tool System Core Implementation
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerTool = registerTool;
exports.getTool = getTool;
exports.getAllTools = getAllTools;
exports.getToolsSchema = getToolsSchema;
exports.loadTools = loadTools;
exports.executeTool = executeTool;
var fs = __importStar(require("fs"));
var path = __importStar(require("path"));
var logger_1 = require("../utils/logger");
var permissions_1 = require("../utils/permissions");
// Store for registered tools
var tools = new Map();
/**
 * Register a tool with the system
 * @param tool The tool to register
 */
function registerTool(tool) {
    if (tools.has(tool.name)) {
        logger_1.logger.logError("Tool with name \"".concat(tool.name, "\" is already registered."), 'Tool Registration');
        return;
    }
    tools.set(tool.name, tool);
    logger_1.logger.logAction('Tool Registered', { name: tool.name });
}
/**
 * Get a tool by name
 * @param name The name of the tool to get
 * @returns The tool, or undefined if not found
 */
function getTool(name) {
    return tools.get(name);
}
/**
 * Get all registered tools
 * @returns Array of all registered tools
 */
function getAllTools() {
    return Array.from(tools.values());
}
/**
 * Create a schema representation of all registered tools
 * Used to inform the AI about available tools
 */
function getToolsSchema() {
    return Array.from(tools.values()).map(function (tool) {
        var _a;
        // Get parameter descriptions to enhance tool description
        var enhancedDescription = tool.description;
        // Add usage guidance
        enhancedDescription += " Use this tool when you need to ".concat(tool.name.toLowerCase(), " in the user's environment.");
        // Add parameter descriptions
        if (tool.parameterSchema && tool.parameterSchema.properties) {
            enhancedDescription += " Parameters:";
            for (var _i = 0, _b = Object.entries(tool.parameterSchema.properties || {}); _i < _b.length; _i++) {
                var _c = _b[_i], paramName = _c[0], paramInfo = _c[1];
                if (paramInfo &&
                    typeof paramInfo === 'object' &&
                    'description' in paramInfo &&
                    paramInfo.description) {
                    var isRequired = ((_a = tool.parameterSchema.required) === null || _a === void 0 ? void 0 : _a.includes(paramName))
                        ? 'required'
                        : 'optional';
                    enhancedDescription += " - ".concat(paramName, " (").concat(isRequired, "): ").concat(paramInfo.description, ".");
                }
            }
        }
        // Add permission info if applicable
        if (tool.requiresPermission) {
            enhancedDescription += " This tool requires user permission before execution.";
        }
        return {
            type: 'function',
            function: {
                name: tool.name,
                description: enhancedDescription,
                parameters: tool.parameterSchema,
            },
        };
    });
}
/**
 * Load all tools from the tools directory
 * @param toolsDir Path to the directory containing tool implementations
 */
function loadTools() {
    return __awaiter(this, arguments, void 0, function (toolsDir) {
        var files, _i, files_1, file, modulePath, module_1;
        if (toolsDir === void 0) { toolsDir = path.join(__dirname); }
        return __generator(this, function (_a) {
            try {
                files = fs.readdirSync(toolsDir);
                for (_i = 0, files_1 = files; _i < files_1.length; _i++) {
                    file = files_1[_i];
                    // Skip index.ts and non-TypeScript files
                    if (file === 'index.ts' ||
                        file === 'index.js' ||
                        (!file.endsWith('.ts') && !file.endsWith('.js'))) {
                        continue;
                    }
                    try {
                        modulePath = path.join(toolsDir, file);
                        module_1 = require(modulePath);
                        // If the module exports a default tool or a tool property, register it
                        if (module_1.default && typeof module_1.default === 'object') {
                            registerTool(module_1.default);
                        }
                        else if (module_1.tool && typeof module_1.tool === 'object') {
                            registerTool(module_1.tool);
                        }
                    }
                    catch (error) {
                        logger_1.logger.logError(error, "Failed to load tool from file: ".concat(file));
                    }
                }
                logger_1.logger.logAction('Tools Loaded', { count: tools.size });
            }
            catch (error) {
                logger_1.logger.logError(error, 'Failed to load tools directory');
            }
            return [2 /*return*/];
        });
    });
}
/**
 * Determine the permission type required for a tool
 * @param toolName Name of the tool
 * @returns Permission type needed for the tool
 */
function getPermissionTypeForTool(toolName) {
    switch (toolName) {
        case 'listDir':
        case 'readFile':
        case 'editFile':
        case 'deleteFile':
        case 'createFile':
        case 'fileSearch':
        case 'ripgrepSearch':
            return permissions_1.PermissionType.FileSystem;
        case 'bash':
        case 'bootstrapProject':
        case 'globalRefactor':
            return permissions_1.PermissionType.ShellCommand;
        case 'semanticEmbed':
        case 'semanticSearch':
        case 'readSemanticSearchFiles':
            return permissions_1.PermissionType.Embedding;
        default:
            // Default to file system permission for unknown tools
            return permissions_1.PermissionType.FileSystem;
    }
}
/**
 * Determine the scope for a permission based on tool and parameters
 * @param toolName Name of the tool
 * @param parameters Parameters passed to the tool
 * @returns Scope string for the permission
 */
function getPermissionScope(toolName, parameters) {
    switch (toolName) {
        case 'listDir':
            return parameters.dirPath;
        case 'readFile':
        case 'editFile':
        case 'deleteFile':
            return parameters.filePath;
        case 'createFile':
            return parameters.filePath;
        case 'bash':
        case 'bootstrapProject':
        case 'globalRefactor':
            // For shell commands and bootstrapping, we could potentially analyze the command
            // and extract the directory affected, but for simplicity
            // we'll return undefined (global permission)
            return undefined;
        default:
            return undefined;
    }
}
/**
 * Check if a tool has permission to execute with the given parameters
 * @param tool The tool to check permissions for
 * @param parameters Parameters being passed to the tool
 * @returns Whether the tool has permission
 */
function checkToolPermission(tool, parameters) {
    return __awaiter(this, void 0, void 0, function () {
        var permissionType, scope, reason, hasPermission;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    // If tool doesn't require permission, allow execution
                    if (!tool.requiresPermission) {
                        return [2 /*return*/, true];
                    }
                    permissionType = getPermissionTypeForTool(tool.name);
                    scope = getPermissionScope(tool.name, parameters);
                    if (tool.name === 'bash') {
                        reason = "Execute command: ".concat(parameters.command);
                    }
                    else if (tool.name === 'bootstrapProject') {
                        reason = "Bootstrap project ".concat(parameters.projectName, " using ").concat(parameters.framework);
                    }
                    else if (tool.name === 'globalRefactor') {
                        reason = "Global refactor: ".concat(parameters.goal);
                    }
                    return [4 /*yield*/, (0, permissions_1.requestPermissionAndWait)(tool.name, permissionType, scope, reason)];
                case 1:
                    hasPermission = _a.sent();
                    if (!hasPermission) {
                        logger_1.logger.logAction('Permission Denied', {
                            tool: tool.name,
                            type: permissionType,
                            scope: scope || 'global',
                        });
                    }
                    return [2 /*return*/, hasPermission];
            }
        });
    });
}
/**
 * Execute a tool based on AI-generated tool call
 * @param toolCall The tool call object from AI response parsing
 * @param context The context for tool execution
 * @returns The result of the tool execution
 */
function executeTool(toolCall, context) {
    return __awaiter(this, void 0, void 0, function () {
        var name, parameters, tool, hasPermission_1, result, error_1, errorMessage;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    name = toolCall.name, parameters = toolCall.parameters;
                    tool = tools.get(name);
                    if (!tool) {
                        logger_1.logger.logError("Tool \"".concat(name, "\" not found"), 'Tool Execution');
                        return [2 /*return*/, {
                                toolName: name,
                                success: false,
                                error: "Tool \"".concat(name, "\" not found"),
                            }];
                    }
                    _a.label = 1;
                case 1:
                    _a.trys.push([1, 4, , 5]);
                    return [4 /*yield*/, checkToolPermission(tool, parameters)];
                case 2:
                    hasPermission_1 = _a.sent();
                    if (!hasPermission_1) {
                        logger_1.logger.logAction('Tool Execution Denied', {
                            tool: name,
                            reason: 'Permission denied by user',
                        });
                        return [2 /*return*/, {
                                toolName: name,
                                success: false,
                                error: 'Permission denied by user',
                            }];
                    }
                    logger_1.logger.logAction('Tool Execution Started', {
                        tool: name,
                        parameters: JSON.stringify(parameters),
                    });
                    return [4 /*yield*/, tool.execute(parameters, context)];
                case 3:
                    result = _a.sent();
                    logger_1.logger.logAction('Tool Execution Completed', {
                        tool: name,
                        success: true,
                    });
                    return [2 /*return*/, {
                            toolName: name,
                            success: true,
                            result: result,
                        }];
                case 4:
                    error_1 = _a.sent();
                    errorMessage = error_1 instanceof Error ? error_1.message : String(error_1);
                    logger_1.logger.logError(error_1, "Tool \"".concat(name, "\" execution failed"));
                    logger_1.logger.logAction('Tool Execution Failed', {
                        tool: name,
                        error: errorMessage,
                    });
                    return [2 /*return*/, {
                            toolName: name,
                            success: false,
                            error: errorMessage,
                        }];
                case 5: return [2 /*return*/];
            }
        });
    });
}
