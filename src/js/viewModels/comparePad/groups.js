define(['ojs/ojcore', 'knockout', 'jquery','appController','ojs/ojarraydataprovider', 'ojs/ojknockout',    
    "ojs/ojbutton", "ojs/ojmenu", "ojs/ojoption", "ojs/ojpopup", "ojs/ojformlayout",
    "ojs/ojselectsingle", "ojs/ojinputtext",  "ojs/ojinputnumber", 'ojs/ojvalidationgroup', "ojs/ojprogress-circle",
    "ojs/ojtable"
    ],
    function (oj, ko, $,app, ArrayDataProvider) {
        class AgentGroupsModel {
            constructor(args) {
                var self = this;
                self.DepName = args.DepName;

                self.group_name = ko.observable();
                self.group_description = ko.observable();
                self.sourceConnectionId = ko.observable();
                self.targetConnectionId = ko.observable();
                self.port = ko.observable();
                self.connection_host = ko.observable();
                self.agentValid = ko.observable();
                self.logs = ko.observable("");
                self.token = ko.observable(null);

                self.currentCancelBehaviorOpt = ko.observable('icon');

                self.eatNonNumbers = (event) => {
                    let charCode = event.which ? event.which : event.keyCode;
                    let char = String.fromCharCode(charCode);
                    let replacedValue = char.replace(/[^0-9]/g, '');
                    if (char !== replacedValue) {
                        event.preventDefault();
                    }
                };

                self.openAddConnectionListener = ()=> {
                    self.getConnections()
                    let popup = document.getElementById('popup1');
                    popup.open('#btnGo');
                }

                self.cancelAddGroupListener = () => {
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


                self.addGroups = () => {
                    const valid = self._checkValidationGroup();
                    if (!valid) {
                        console.error("❌ Validation failed");
                        return;
                    }

                    self.cancelAddGroupListener();

                    let popup = document.getElementById('popup2');
                    if (popup) popup.open();

                    const postGroup = (token, retry = false) => {
                        return $.ajax({
                            url: self.DepName() + "/addVeridataGroups",
                            type: 'POST',
                            data: JSON.stringify({
                                name: self.group_name(),
                                description: self.group_description(),
                                sourceConnectionId: self.sourceConnectionId(),
                                targetConnectionId: self.targetConnectionId(),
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

                            if (self.getGroups) {
                                self.getGroups();
                            }
                        })
                        .catch(function (err) {
                            console.error("❌ Failed to create Group:", err);
                            if (err.status === 401 && !retry) {
                                console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                self.token(null); 
                                return self.initToken()
                                    .then(newToken => postGroup(newToken, true))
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
                        .then(token => postGroup(token))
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
                
                self.connectionsArray = ko.observableArray();
                self.getConnections = ()=>{
                    const fetchConnections = (token, retry = false) => {
                        return $.ajax({
                            url: self.DepName() + "/getVeridataConnections",
                            type: 'POST',
                            data: JSON.stringify({
                                token: token
                            }),
                            contentType: 'application/json', 
                            dataType: 'json',
                            timeout: sessionStorage.getItem("timeInetrval"),
                            context: self
                        })
                        .then(function (connections) {
                            const formattedConnections = connections.map(conn => {
                                return {
                                    label: conn.name,
                                    value: conn.id
                                };
                            });                                                              
                            self.connectionsArray(formattedConnections)
                        })
                        .catch(function (err) {
                            console.error("❌ Error in flow:", err);
                            if (err.status === 401 && !retry) {
                                console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                self.token(null); // clear cached token
                                return self.initToken()
                                    .then(newToken => fetchConnections(newToken, true))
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
                        .then(token => fetchConnections(token))
                        .catch(err => {
                            console.error("❌ Failed to initialize token:", err);
                            if (popup) popup.close();
                        });
                }

                self.connectionsDp = new ArrayDataProvider(self.connectionsArray, {
                    keyAttributes: 'value'
                });

                self.groups = ko.observableArray([]);
                self.getGroups = ()=>{
                    const busyContext = oj.Context.getPageContext().getBusyContext();
                    busyContext.whenReady().then(() => {
                        let popup = document.getElementById('popup2');
                        if (popup) popup.open();
                        const fetchGroups = (token, retry = false) => {
                            return $.ajax({
                                url: self.DepName() + "/getVeridataGroups",
                                type: 'POST',
                                data: JSON.stringify({
                                    token: token
                                }),
                                contentType: 'application/json', 
                                dataType: 'json',
                                timeout: sessionStorage.getItem("timeInetrval"),
                                context: self
                            })
                            .then(function (groups) {
                                const formattedGroups = groups.map(group => {
                                    return {
                                        ...group,
                                        createdOn: group.createdOn ? new Date(group.createdOn).toLocaleString() : null,
                                        updatedOn: group.updatedOn ? new Date(group.updatedOn).toLocaleString() : null,

                                        sourceConnectionId: group.sourceConnection?.id || null,
                                        sourceConnectionName: group.sourceConnection?.name || null,

                                        targetConnectionId: group.targetConnection?.id || null,
                                        targetConnectionName: group.targetConnection?.name || null
                                    };
                                });                            
                                self.groups(formattedGroups)
                                if (popup) popup.close();
                            })
                            .catch(function (err) {
                                console.error("❌ Error in flow:", err);
                                if (err.status === 401 && !retry) {
                                    console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                    self.token(null); // clear cached token
                                    return self.initToken()
                                        .then(newToken => fetchGroups(newToken, true))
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
                            .then(token => fetchGroups(token))
                            .catch(err => {
                                console.error("❌ Failed to initialize token:", err);
                                if (popup) popup.close();
                            });
                    })
                }
                
                self.groupsDataProvider = new ArrayDataProvider(self.groups, {
                    keyAttributes: 'id'
                });

                self.deleteGroupId = ko.observable();
                self.deleteGroup = (id)=>{
                    self.deleteGroupId(id)
                    let popup = document.getElementById('deleteConfirmation');
                    if (popup) popup.open();
                }

                self.cancelDeleteConfirmation = ()=>{
                    let popup = document.getElementById('deleteConfirmation');
                    if (popup) popup.close();
                }

                self.removeGroup = ()=>{
                    self.cancelDeleteConfirmation();
                    let popup = document.getElementById('popup2');
                    if (popup) popup.open();

                    const removeGroup1 = (token, retry = false) => {
                        return $.ajax({
                            url: self.DepName() + "/deleteVeridataGroup",
                            type: "POST",
                            contentType: "application/json",
                            data: JSON.stringify({
                                id: self.deleteGroupId(),
                                token: token
                            })
                        })
                        .then(function (data) {
                            let popup = document.getElementById('popup2');
                            if (popup) popup.close();
                            self.getGroups();
                        })
                        .catch(function (err) {
                            console.error("❌ Failed to fetch group:", err);
                            if (err.status === 401 && !retry) {
                                console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                self.token(null); // clear cached token
                                return self.initToken()
                                    .then(newToken => removeGroup1(newToken, true))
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
                        .then(token => removeGroup1(token))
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
                        self.getGroups();
                    }
                };
            }
        }
        return AgentGroupsModel;
    }
);
