define(['ojs/ojcore', 'knockout', 'jquery','appController','ojs/ojarraydataprovider', 'ojs/ojknockout',    
    "ojs/ojbutton", "ojs/ojmenu", "ojs/ojoption", "ojs/ojpopup", "ojs/ojformlayout",
    "ojs/ojselectsingle", "ojs/ojinputtext",  "ojs/ojinputnumber", 'ojs/ojvalidationgroup', "ojs/ojprogress-circle",
    "ojs/ojtable",  "ojs/ojcheckboxset", "ojs/ojmessages"
    ],
    function (oj, ko, $,app, ArrayDataProvider) {
        class AgentConnectionModel {
            constructor(args) {
                var self = this;
                self.DepName = args.DepName;

                self.connection_name = ko.observable();
                self.connection_description = ko.observable();
                self.dbname = ko.observable();
                self.connection_agent = ko.observable();
                self.port = ko.observable();
                self.connection_host = ko.observable();
                self.database_username = ko.observable();
                self.database_password = ko.observable();
                self.sslverify = ko.observableArray();
                self.agentValid = ko.observable();
                self.logs = ko.observable("");

                self.token = ko.observable();
                self.mode = ko.observable('add');

                self.currentCancelBehaviorOpt = ko.observable('icon');

                self.verifyAgentProgressValue = ko.observable(0);
                self.verifyDatabaseProgressValue = ko.observable(0)

                self.eatNonNumbers = (event) => {
                    let charCode = event.which ? event.which : event.keyCode;
                    let char = String.fromCharCode(charCode);
                    let replacedValue = char.replace(/[^0-9]/g, '');
                    if (char !== replacedValue) {
                        event.preventDefault();
                    }
                };

                self.dbnamesArray =  ko.observableArray([
                    { id: 1, label: 'ORACLE', value: 'ORACLE'},
                ]);

                self.dbTypesDp = new ArrayDataProvider(self.dbnamesArray, {
                    keyAttributes: 'value'
                });

                self.openAddConnectionListener = ()=> {
                    let popup = document.getElementById('popup1');
                    popup.open('#btnGo');
                    self.mode('add')
                }

                self.cancelAddConnectionListener = () => {
                    let popup = document.getElementById('popup1');
                    popup.close();
                }
                
                self.cancelLogListener = () => {
                    let log_popup = document.getElementById('log-popup');
                    log_popup.close(); 
                }

                self.getVeridataToken = ()=>{
                    return $.ajax({
                        url: self.DepName() + "/getVeridataToken",
                        type: 'GET',
                        timeout: sessionStorage.getItem("timeInetrval"),
                        context: self,
                        error: function (xhr, textStatus, errorThrown) {
                            if (textStatus === 'timeout' || textStatus === 'error') {
                                console.error("❌ Token request failed:", textStatus, errorThrown);
                            }
                        }
                    });
                }

                self.initToken = () => {
                    if (self.token()) {
                        return Promise.resolve(self.token());
                    }

                    return self.getVeridataToken().then(function (data) {
                        const token = data.token || data;
                        self.token(token); 
                        return token;
                    })
                    .catch(function (err) {
                        console.error("❌ Failed to get token:", err);
                        return Promise.reject(err);
                    });
                };
                
                self.messages = ko.observableArray([]);
                self.messagesDataprovider = new ArrayDataProvider(self.messages, {
                   keyAttributes: 'id'
                });
                
                self.addConnection = () => {
                    const valid = self._checkValidationGroup();
                    if (!valid) {
                        console.error("❌ Validation failed");
                        return;
                    }

                    self.cancelAddConnectionListener();
                    
                    
                    let popup = document.getElementById('popup2');
                    if (popup) popup.open();

                    const postConnection = (token, retry = false) => {
                        const sslVerify = self.sslverify().length===0 ? false : true
                        return $.ajax({
                            url: self.DepName() + "/addVeridataConnection",
                            type: 'POST',
                            data: JSON.stringify({
                                name: self.connection_name(),
                                description: self.connection_description(),
                                host: self.connection_host(),
                                port: self.port(),
                                dbType: self.dbname(),
                                ssl: sslVerify,
                                userName: self.database_username(),
                                password: self.database_password(),
                                token: token
                            }),
                            contentType: "application/json", 
                            dataType: 'json',
                            timeout: sessionStorage.getItem("timeInetrval"),
                            context: self
                        })
                        .then(function (response) {
                            let popup = document.getElementById('popup2');
                            if (popup) popup.close();

                            if (self.getConnections) {
                                self.getConnections();
                            }
                        })
                        .catch(function (err) {
                            console.error("❌ Failed to create connection:", err);
                            if (err.status === 401 && !retry) {
                                console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                self.token(null); // clear cached token
                                return self.initToken()
                                    .then(newToken => postConnection(newToken, true))
                                    .catch(tokenErr => {
                                        console.error("❌ Failed to refresh token:", tokenErr);
                                        if (popup) popup.close();
                                    });
                            } else {
                                if (popup) popup.close();
                            }
                        });
                    }

                    self.initToken()
                        .then(token => postConnection(token))
                        .catch(err => {
                            console.error("❌ Failed to initialize token:", err);
                            if (popup) popup.close();
                        });
                };


                self._checkValidationGroup = () => {
                    const agentValidator = document.getElementById('AgentAddValidator');
                    if (agentValidator.valid === 'valid') {
                        return true;
                    }
                    else {
                        agentValidator.showMessages();
                        agentValidator.focusOn('@firstInvalidShown');
                        return false;
                    }
                }
                
                self.getConnections = ()=>{
                    const busyContext = oj.Context.getPageContext().getBusyContext();
                    busyContext.whenReady().then(() => {
                        let popup = document.getElementById('popup2');
                        if (popup) popup.open();
                        const fetchConnections = (token, retry = false) => {
                            return $.ajax({
                                url: self.DepName() + "/getVeridataConnections",
                                type: 'POST',
                                data: JSON.stringify({ token: token }),
                                contentType: 'application/json', 
                                dataType: 'json',
                                timeout: sessionStorage.getItem("timeInetrval"),
                                context: self
                            })
                            .then(function (connections) {
                                const formattedConnections = connections.map(conn => {
                                    return {
                                        ...conn,
                                        createdOn: conn.createdOn ? new Date(conn.createdOn).toLocaleString() : null,
                                        updatedOn: conn.updatedOn ? new Date(conn.updatedOn).toLocaleString() : null
                                    };
                                });                                        
                                self.connections(formattedConnections)
                                if (popup) popup.close();
                            })
                            .catch(function (err) {
                                console.error("❌ Error in flow:", err);
                                if (err.status === 401 && !retry) {
                                    console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                    self.token(null);
                                    return self.initToken()
                                        .then(newToken => fetchConnections(newToken, true))
                                        .catch(tokenErr => {
                                            console.error("❌ Failed to refresh token:", tokenErr);
                                        });
                                } else {
                                    console.error("❌ Request failed permanently:", err);
                                }
                                if (popup) popup.close();
                            });
                        }
                        self.initToken()
                            .then(token => fetchConnections(token))
                            .catch(err => {
                                console.error("❌ Failed to initialize token:", err);
                            });
                    })
                }

                self.connections = ko.observableArray([]);
                self.connectionDataProvider = new ArrayDataProvider(self.connections, {
                    keyAttributes: 'id'
                });

                self.deleteConnectionId = ko.observable();
                self.deleteConnection = (id)=>{
                    self.deleteConnectionId(id)    
                    let popup = document.getElementById('deleteConfirmation');
                    if (popup) popup.open();
                }

                self.cancelDeleteConfirmation = ()=>{
                    let popup = document.getElementById('deleteConfirmation');
                    if (popup) popup.close();
                }

                self.removeConnection = ()=>{
                    self.cancelDeleteConfirmation();
                    let popup = document.getElementById('popup2');
                    if (popup) popup.open();

                    const deleteConnection1 = (token, retry = false) => {
                        return $.ajax({
                            url: self.DepName() + "/deleteVeridataConnection",
                            type: "POST",
                            contentType: "application/json",
                            data: JSON.stringify({
                                id: self.deleteConnectionId(),
                                token: token
                            })
                        })
                        .then(function (data) {
                            let popup = document.getElementById('popup2');
                            if (popup) popup.close();
                            self.getConnections();
                        })
                        .catch(function (err) {
                            console.error("❌ Failed to fetch connection:", err);
                            if (err.status === 401 && !retry) {
                                console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                self.token(null);
                                return self.initToken()
                                    .then(newToken => deleteConnection1(newToken, true))
                                    .catch(tokenErr => {
                                        console.error("❌ Failed to refresh token:", tokenErr);
                                    });
                            } else {
                                console.error("❌ Request failed permanently:", err);
                            }
                        });
                    }
                    self.initToken()
                        .then(token => deleteConnection1(token))
                        .catch(err => {
                            console.error("❌ Failed to initialize token:", err);
                        });
                }

                self.edit_connection_name = ko.observable();
                self.edit_dbname = ko.observable();
                self.edit_connection_description = ko.observable();
                self.edit_connection_host = ko.observable();
                self.edit_port = ko.observable();
                self.edit_database_username = ko.observable();
                self.edit_database_password = ko.observable();
                self.edit_sslverify = ko.observableArray();

                self.edit_verifyAgentProgressValue = ko.observable(0);
                self.edit_verifyDatabaseProgressValue = ko.observable(0)

                self.handleVerifyAgent = async () => {
                    const isEdit = self.mode() === 'edit';

                    const host = isEdit ? self.edit_connection_host() : self.connection_host();
                    const port = isEdit ? self.edit_port() : self.port();
                    const dbType = isEdit ? self.edit_dbname() : self.dbname();
                    const sslVerify = (isEdit ? self.edit_sslverify() : self.sslverify()).length === 0 ? false : true;

                    const progress = isEdit ? self.edit_verifyAgentProgressValue : self.verifyAgentProgressValue;

                    progress(-1);
                    
                    const verifyAgent1 = (token, retry=false)=>{
                        return $.ajax({
                            url: self.DepName() + "/validateAgentConnection",
                            type: "POST",
                            contentType: "application/json",
                            data: JSON.stringify({
                                host,
                                port,
                                ssl: sslVerify,
                                dbType,
                                token
                            })
                        })
                        .then((data) => {
                            progress(0);
                            self.messages.push({
                                severity: "confirmation",
                                summary: "Agent Validation Success",
                                autoTimeout: 6000
                            });
                        })
                        .catch((err) => {
                            progress(0);                         
                            console.error("❌ Agent validation failed:", err);

                            if (err.status === 401 && !retry) {
                                console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                self.token(null);

                                return self.initToken()
                                    .then(newToken => verifyAgent1(newToken, true))
                                    .catch(tokenErr => console.error("❌ Failed to refresh token:", tokenErr));
                            } else {
                                self.messages.push({
                                    severity: "error",
                                    summary: "Agent Validation Failed",
                                    autoTimeout: 6000
                                });
                            }
                        });
                    }
                    self.initToken()
                        .then(token => verifyAgent1(token))
                        .catch(err => {
                            progress(0);
                            console.error("❌ Failed to initialize token:", err);
                        });
                };

                self.handleTestConnection = async () => {
                    const isEdit = self.mode() === 'edit';

                    const host = isEdit ? self.edit_connection_host() : self.connection_host();
                    const port = isEdit ? self.edit_port() : self.port();
                    const user = isEdit ? self.edit_database_username() : self.database_username();
                    const pass = isEdit ? self.edit_database_password() : self.database_password();
                    const sslVerify = (isEdit ? self.edit_sslverify() : self.sslverify()).length === 0 ? false : true;

                    const progress = isEdit ? self.edit_verifyDatabaseProgressValue : self.verifyDatabaseProgressValue;
                    progress(-1);

                    const testConn1 = (token, retry = false) => {
                        return $.ajax({
                            url: self.DepName() + "/verifyDatabaseConnection",
                            type: "POST",
                            contentType: "application/json",
                            data: JSON.stringify({
                                host,
                                port,
                                ssl: sslVerify,
                                userName: user,
                                password: pass,
                                token
                            })
                        })
                        .then((data) => {
                            progress(0);
                            self.messages.push({
                                severity: "confirmation",
                                summary: "Database Connection Success",
                                autoTimeout: 6000
                            });
                        })
                        .catch((err) => {
                            progress(0);
                            console.error("❌ Database connection failed:", err);

                            if (err.status === 401 && !retry) {
                                console.warn("⚠️ Token expired. Regenerating token and retrying...");

                                self.token(null);
                                return self.initToken()
                                    .then(newToken => testConn1(newToken, true))
                                    .catch(tokenErr => console.error("❌ Failed to refresh token:", tokenErr));
                            } else {
                                self.messages.push({
                                    severity: "error",
                                    summary: "Database Connection Failed",
                                    autoTimeout: 6000
                                });
                            }
                        });
                    };

                    self.initToken()
                        .then(token => testConn1(token))
                        .catch(err => {
                            progress(0);
                            console.error("❌ Failed to initialize token:", err);
                        });
                };

                self.conn_id = ko.observable();

                self.openEditConnectionListener = ()=> {
                    let popup = document.getElementById('editConnectionPopup');
                    popup.open('#btnGo');
                    self.mode('edit')
                }

                self.cancelEditConnectionListener = () => {
                    let popup = document.getElementById('editConnectionPopup');
                    popup.close();
                }

                self.editConnection = (id)=>{
                    self.conn_id(id);
                    let popup = document.getElementById('popup2');
                    if (popup) popup.open();
                    self.getVeridataToken()
                    .then(function (data) {
                        var token = data.token || data;     
                        return $.ajax({
                            url: self.DepName() + "/getVeridataConnectionWithId",
                            type: "POST",
                            contentType: "application/json",
                            data: JSON.stringify({
                                id: id,
                                token: token
                            })
                        });
                    })
                    .then(function (data) {
                        self.edit_connection_name(data.name);
                        self.edit_dbname(data.dbType);
                        self.edit_connection_description(data.description);
                        self.edit_connection_host(data.host);
                        self.edit_port(data.port);
                        self.edit_database_username(data.username);
                        self.edit_database_password("");
                        const sslValue = String(data.settings.ssl).toLowerCase() === "true";                        
                        self.edit_sslverify(sslValue ? [sslValue] : []);

                        let popup = document.getElementById('popup2');
                        if (popup) popup.close();
                        self.openEditConnectionListener()
                    })
                    .catch(function (err) {
                        console.error("❌ Failed to fetch connection:", err);
                        let popup = document.getElementById('popup2');
                        if (popup) popup.close();
                    });
                }

                self.updateConnection = (id)=>{
                    const valid = self._checkValidationGroup();
                    if (!valid) {
                        console.error("❌ Validation failed");
                        return;
                    }

                    self.cancelEditConnectionListener();                   
                    
                    let popup = document.getElementById('popup2');
                    if (popup) popup.open();

                    const putConnection = (token, retry = false) => {
                        const sslVerify = self.edit_sslverify().length===0 ? false : true
                        return $.ajax({
                            url: self.DepName() + "/updateVeridataConnection",
                            type: 'POST',
                            data: JSON.stringify({
                                conn_id: self.conn_id(),
                                description: self.edit_connection_description(),
                                host: self.edit_connection_host(),
                                port: self.edit_port(),
                                dbType: self.edit_dbname(),
                                ssl: sslVerify,
                                userName: self.edit_database_username(),
                                password: self.edit_database_password(),
                                token: token
                            }),
                            contentType: "application/json", 
                            dataType: 'json',
                            timeout: sessionStorage.getItem("timeInetrval"),
                            context: self
                        })
                        .then(function (response) {                                             
                            self.messages.push({
                                severity: "confirmation",
                                summary: "Updation Success",
                                autoTimeout: 6000
                            });
                            if (self.getConnections) {
                                self.getConnections();
                            }                            
                            let popup = document.getElementById('popup2');
                            if (popup) popup.close();
                        })
                        .catch(function (err) {
                            console.error("❌ Failed to update connection:", err);
                            if (err.status === 401 && !retry) {
                                console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                self.token(null); // clear cached token
                                return self.initToken()
                                    .then(newToken => putConnection(newToken, true))
                                    .catch(tokenErr => {
                                        console.error("❌ Failed to refresh token:", tokenErr);
                                        if (popup) popup.close();
                                    });
                            } else {
                                if (popup) popup.close();
                            }
                        });
                    }

                    self.initToken()
                        .then(token => putConnection(token))
                        .catch(err => {
                            console.error("❌ Failed to initialize token:", err);
                            if (popup) popup.close();
                        });
                }

                self.connected = function () { 
                    if (sessionStorage.getItem("userName")==null) {
                        oj.Router.rootInstance.go('signin');
                    }
                    else{
                        app.onAppSuccess();    
                        self.getConnections();
                    }
                };
            }
        }
        return AgentConnectionModel;
    }
);
